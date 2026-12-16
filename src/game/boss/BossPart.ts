import * as THREE from 'three';
import { BOSS_CORE_RADIUS, type BossPiece } from '../../config/bossLayout';
import { newTargetId, type TargetBase } from '../combat/Target';
import { createGlowSprite } from '../engine/assets';
import { createBodyMaterial, createGlowMaterial, createRockMeshes, models } from '../engine/ModelLibrary';
import type { Particles } from '../engine/Particles';

export type BossPartKind = 'turret' | 'shard' | 'core';

/** A turret, shell shard or the planet core of a boss. All three are shootable. */
export class BossPart implements TargetBase {
  readonly kind = 'boss' as const;
  readonly id = newTargetId();
  readonly part: BossPartKind;
  readonly group = new THREE.Group();
  /** world position, synced by `sync()` after the boss moves */
  readonly position = new THREE.Vector3();
  readonly radius: number;
  readonly maxHp: number;
  readonly hudColor: string;
  /** time until this turret can fire again */
  cooldown = 0;
  hp: number;
  dead = false;
  /** the core is invulnerable while the shell is still up */
  shielded = false;

  private readonly body: THREE.MeshStandardMaterial;
  private readonly glowMat: THREE.MeshStandardMaterial;
  private readonly glow: THREE.Sprite;
  private readonly ownGeo: THREE.BufferGeometry | null = null;
  private readonly colorHex: number;
  private flash = 0;
  private readonly spin: number;

  constructor(
    piece: BossPiece,
    part: BossPartKind,
    hp: number,
    scale: number,
    color: number,
    useModels: boolean,
    readonly velocity: THREE.Vector3,
  ) {
    this.part = part;
    this.hp = this.maxHp = hp;
    this.colorHex = color;
    this.hudColor = `#${new THREE.Color(color).getHexString()}`;
    this.radius = (part === 'core' ? BOSS_CORE_RADIUS : part === 'turret' ? 3.6 : 3.2) * scale * piece.scale;
    this.cooldown = part === 'turret' ? 1 + Math.random() * 2 : 0;

    this.body = createBodyMaterial(!!models.rock(piece.model)?.body?.attributes.color);
    this.glowMat = createGlowMaterial();
    this.body.color.setHex(color);
    this.glowMat.color.setHex(color);
    this.glowMat.emissive.setHex(color);
    const shape = useModels ? models.rock(part === 'core' ? 'planet' : piece.model) : null;
    if (shape) {
      const meshes = createRockMeshes(shape, this.body, this.glowMat);
      meshes.scale.setScalar(this.radius / shape.radius);
      this.group.add(meshes);
    } else {
      const geo = part === 'core' ? new THREE.IcosahedronGeometry(this.radius, 2) : new THREE.OctahedronGeometry(this.radius, 0);
      this.ownGeo = geo;
      this.group.add(new THREE.Mesh(geo, this.body));
    }
    this.glow = createGlowSprite(color, this.radius * (part === 'core' ? 4 : 3), 0.35);
    this.group.add(this.glow);
    this.group.position.set(...piece.pos).multiplyScalar(scale);
    this.group.quaternion.set(...piece.quat);
    this.spin = part === 'core' ? 0.05 : 0.25;
    this.sync();
  }

  get vulnerable(): boolean {
    return !this.shielded;
  }

  /** Boss parts don't fly at you; only their projectiles have a countdown. */
  get eta(): number {
    return Infinity;
  }

  /** Refresh the world position after the boss has moved / turned. */
  sync() {
    this.group.getWorldPosition(this.position);
  }

  flashHit() {
    this.flash = 1;
  }

  update(dt: number, time: number, particles: Particles) {
    this.sync();
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4);
    this.body.emissive.setHex(this.flash > 0 ? 0xffffff : this.colorHex);
    this.body.emissiveIntensity = 0.35 + this.flash * 2;
    this.glowMat.emissiveIntensity = 1.2 + this.flash * 2 + 0.25 * Math.sin(time * 4 + this.id);
    this.glow.material.opacity = (this.shielded ? 0.2 : 0.35) + this.flash * 0.4;
    this.group.rotateY(this.spin * dt);
    if (this.shielded && Math.random() < dt * 8) {
      particles.spawnDecor(
        this.position.clone().add(new THREE.Vector3().randomDirection().multiplyScalar(this.radius)),
        this.velocity,
        new THREE.Color(this.hudColor),
        0.18, 0.3, 2,
      );
    }
  }

  dispose() {
    this.group.parent?.remove(this.group);
    this.body.dispose();
    this.glowMat.dispose();
    this.glow.material.dispose();
    this.ownGeo?.dispose();
  }
}
