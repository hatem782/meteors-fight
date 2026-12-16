import * as THREE from 'three';
import { GAME } from '../../config/constants';
import { BOSS_CORE_RADIUS, BOSS_SHARDS, BOSS_TURRETS, type BossPiece } from '../../config/bossLayout';
import { BOSS_COLORS, type BossDef } from '../../config/bosses';
import { getSettings } from '../../state/settingsStore';
import { rand } from '../../utils/math';
import type { Particles } from '../engine/Particles';
import { BossPart } from './BossPart';
import { BossProjectile, BossProjectiles } from './BossProjectiles';

export type BossPhase = 'armed' | 'armor' | 'core';

export interface BossEvents {
  onPartDestroyed(part: BossPart): void;
  onProjectileImpact(orb: BossProjectile): void;
  onMinions(count: number): void;
  onRam(damage: number): void;
  onDefeated(): void;
  onPhase?(phase: BossPhase): void;
}

const CORE_PIECE: BossPiece = { model: 'planet', color: 'blue', pos: [0, 0, 0], quat: [0, 0, 0, 1], scale: 1 };

/**
 * One boss, built from the Unity prefab layout (config/bossLayout.ts) and the converted
 * models. Three phases: shoot the turrets → break the shell → kill the exposed core.
 * While the shell is up the core is shielded and the boss stays put; afterwards it
 * approaches and rams. The Hive Mother and Void Titan also launch meteor minions.
 */
export class Boss {
  readonly group = new THREE.Group();
  readonly parts: BossPart[] = [];
  readonly core: BossPart;
  readonly projectiles: BossProjectiles;
  /** world position of the boss (the group's position) */
  readonly position = this.group.position;
  readonly velocity = new THREE.Vector3();
  phase: BossPhase = 'armed';
  dead = false;
  hp: number;
  maxHp: number;

  private readonly shell = new THREE.Group();
  private readonly bubbleMat: THREE.MeshBasicMaterial;
  private readonly bubbleGeo: THREE.BufferGeometry;
  private readonly bubble: THREE.Mesh;
  private readonly useModels: boolean;
  private turretsLeft: number;
  private shardsLeft: number;
  private minionTimer: number;
  private ramCooldown = 0;

  constructor(
    readonly def: BossDef,
    hpMul: number,
    position: THREE.Vector3,
    scene: THREE.Scene,
    private readonly events: BossEvents,
    useModels = getSettings().models,
  ) {
    this.useModels = useModels;
    this.group.position.copy(position);
    this.projectiles = new BossProjectiles(scene);
    this.group.add(this.shell);

    this.core = new BossPart(CORE_PIECE, 'core', Math.round(def.coreHp * hpMul), def.scale, def.coreColor, useModels, this.velocity);
    this.core.shielded = true;
    this.core.cooldown = 2;
    this.parts.push(this.core);
    this.shell.add(this.core.group);

    for (const piece of BOSS_SHARDS.slice(0, def.shards)) {
      const part = new BossPart(piece, 'shard', def.shardHp * hpMul, def.scale, BOSS_COLORS[piece.color], useModels, this.velocity);
      this.parts.push(part);
      this.shell.add(part.group);
    }
    for (const index of def.turrets) {
      const piece = BOSS_TURRETS[index];
      if (!piece) continue;
      const part = new BossPart(piece, 'turret', def.turretHp * hpMul, def.scale, BOSS_COLORS[piece.color], useModels, this.velocity);
      this.parts.push(part);
      this.group.add(part.group);
    }
    this.turretsLeft = this.parts.filter(p => p.part === 'turret').length;
    this.shardsLeft = this.parts.filter(p => p.part === 'shard').length;

    this.bubbleGeo = new THREE.IcosahedronGeometry(BOSS_CORE_RADIUS * def.scale * 1.35, 2);
    this.bubbleMat = new THREE.MeshBasicMaterial({
      color: def.coreColor, wireframe: true, transparent: true, opacity: 0.22,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.bubble = new THREE.Mesh(this.bubbleGeo, this.bubbleMat);
    this.group.add(this.bubble);

    this.maxHp = this.parts.reduce((sum, p) => sum + p.maxHp, 0);
    this.hp = this.maxHp;
    this.minionTimer = def.minionInterval;
    this.group.lookAt(0, 0, 0);
    for (const part of this.parts) part.sync();
    scene.add(this.group);
  }

  get phaseLabel(): string {
    return this.phase === 'armed' ? 'ARMED' : this.phase === 'armor' ? 'ARMOR' : 'CORE';
  }

  update(dt: number, time: number, particles: Particles) {
    if (this.dead) return;
    this.group.lookAt(0, 0, 0);
    this.shell.rotation.y += dt * (this.phase === 'core' ? 0.28 : 0.12);

    const speed = this.phase === 'armor' ? this.def.approachSpeed[0] : this.phase === 'core' ? this.def.approachSpeed[1] : 0;
    if (speed > 0) {
      this.velocity.copy(this.position).normalize().multiplyScalar(-speed);
      this.position.addScaledVector(this.velocity, dt);
    } else {
      this.velocity.set(0, 0, 0);
    }
    this.updatePhase();
    for (const part of this.parts) if (!part.dead) part.update(dt, time, particles);

    this.fire(dt);
    this.updateMinions(dt);
    this.updateRam(dt);
    this.bubble.visible = this.core.shielded;
    this.bubbleMat.opacity = 0.16 + 0.1 * Math.sin(time * 3);
    this.projectiles.update(dt, time, particles, orb => this.events.onProjectileImpact(orb));
  }

  /** Called by the battlefield when a part runs out of hit points. */
  killPart(part: BossPart) {
    if (part.dead || this.dead) return;
    part.dead = true;
    if (part.part === 'turret') this.turretsLeft--;
    if (part.part === 'shard') this.shardsLeft--;
    this.hp = this.parts.reduce((sum, p) => sum + (p.dead ? 0 : p.hp), 0);
    this.updatePhase();
    if (part === this.core) {
      this.dead = true;
      this.events.onDefeated();
    } else {
      this.events.onPartDestroyed(part);
    }
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.group);
    this.projectiles.clear();
    for (const part of this.parts) part.dispose();
    this.bubbleGeo.dispose();
    this.bubbleMat.dispose();
  }

  private updatePhase() {
    const next: BossPhase = this.turretsLeft > 0 ? 'armed' : this.shardsLeft > 0 ? 'armor' : 'core';
    if (next === this.phase) return;
    this.phase = next;
    this.core.shielded = next !== 'core';
    if (next === 'core') this.core.cooldown = Math.min(this.core.cooldown, 1.2);
    this.events.onPhase?.(next);
  }

  private fire(dt: number) {
    const interval = this.def.fireInterval * (this.phase === 'core' ? 0.6 : 1);
    for (const part of this.parts) {
      if (part.dead || part.part === 'shard') continue;
      if (this.phase !== 'core' && part.part !== 'turret') continue;
      part.cooldown -= dt;
      if (part.cooldown > 0) continue;
      part.cooldown = interval * rand(0.8, 1.2);
      const direction = part.position.lengthSq() > 0.01
        ? part.position.clone().normalize().negate()
        : new THREE.Vector3(0, 0, -1);
      this.projectiles.spawn(part.position, direction.multiplyScalar(this.def.projectileSpeed), this.def.projectileDamage, this.useModels);
    }
  }

  private updateMinions(dt: number) {
    if (this.def.minionInterval <= 0 || this.phase === 'armed') return;
    this.minionTimer -= dt;
    if (this.minionTimer > 0) return;
    this.minionTimer = this.def.minionInterval;
    this.events.onMinions(2 + Math.floor(Math.random() * 3));
  }

  private updateRam(dt: number) {
    this.ramCooldown = Math.max(0, this.ramCooldown - dt);
    if (this.ramCooldown > 0 || this.position.length() > GAME.playerHitRadius + this.core.radius + 1.5) return;
    this.events.onRam(this.def.ramDamage);
    this.ramCooldown = 6;
    this.position.setLength(Math.max(14, this.position.length() * 1.6));
  }
}
