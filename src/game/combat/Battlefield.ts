import * as THREE from 'three';
import { BOSSES, type BossId } from '../../config/bosses';
import type { RunStats } from '../../config/upgrades';
import { segmentHitsSphere } from '../../utils/math';
import type { Sfx } from '../audio/Sfx';
import { Boss, type BossPhase } from '../boss/Boss';
import type { BossPart } from '../boss/BossPart';
import type { BossProjectile } from '../boss/BossProjectiles';
import { explode } from '../effects/explosions';
import type { Particles } from '../engine/Particles';
import type { Meteor } from '../meteors/Meteor';
import type { MeteorField } from '../meteors/MeteorField';
import { applyHitEffects, bounce, rollDamage } from './hitEffects';
import type { Target } from './Target';

export interface BattlefieldEvents {
  onBossSpawned(boss: Boss): void;
  onBossDefeated(boss: Boss): void;
  onBossPhase(phase: BossPhase): void;
  onProjectileImpact(orb: BossProjectile): void;
  onRam(damage: number): void;
  onMinions(count: number): void;
}

const rayPoint = new THREE.Vector3();

/**
 * The single place weapons ask "what can I shoot?" and "what did I hit?".
 * Owns the meteor field, the current boss and its projectiles; applies damage
 * (armour, shields and the crit/splash/chain/cryo cards) to every kind of target.
 */
export class Battlefield {
  boss: Boss | null = null;
  /** >0 while splash/chain damage is being applied, so effects don't recurse */
  private effectDepth = 0;

  constructor(
    readonly field: MeteorField,
    private readonly scene: THREE.Scene,
    private readonly particles: Particles,
    private readonly sfx: Sfx,
    private readonly stats: () => RunStats,
    private readonly events: BattlefieldEvents,
  ) {
    field.events.onHit = (target, at, amount) => this.afterHit(target, at, amount);
  }

  /** Everything shootable: live meteors, boss parts and boss energy orbs. */
  get targets(): readonly Target[] {
    const list: Target[] = [...this.field.alive];
    if (this.boss && !this.boss.dead) {
      for (const part of this.boss.parts) if (!part.dead) list.push(part);
      for (const orb of this.boss.projectiles.targets) if (!orb.dead) list.push(orb);
    }
    return list;
  }

  get bossPhase(): BossPhase | null {
    return this.boss && !this.boss.dead ? this.boss.phase : null;
  }

  /** First target a segment passes through (fast bolts and hit-scan weapons). */
  raycast(p0: THREE.Vector3, p1: THREE.Vector3, pad = 0): Target | null {
    let best: Target | null = null;
    let bestDist = Infinity;
    for (const target of this.targets) {
      if (target.dead || !segmentHitsSphere(p0, p1, target.position, target.radius + pad, rayPoint)) continue;
      const dist = p0.distanceToSquared(rayPoint);
      if (dist < bestDist) { bestDist = dist; best = target; }
    }
    return best;
  }

  /** The target that reaches the player first (orbs count; boss parts do not). */
  mostUrgent(exclude?: ReadonlySet<Target>): Target | null {
    let best: Target | null = null;
    for (const target of this.targets) {
      if (target.dead || exclude?.has(target)) continue;
      if (!best || target.eta < best.eta) best = target;
    }
    return best;
  }

  /** Seconds until the next impact of any kind. */
  soonestImpact(): number {
    let min = this.field.soonestImpact();
    if (this.boss) for (const orb of this.boss.projectiles.targets) if (!orb.dead) min = Math.min(min, orb.eta);
    return min;
  }

  /** Apply damage at a point. Returns false when the hit bounced off a shield. */
  damage(target: Target, amount: number, at: THREE.Vector3): boolean {
    if (target.dead) return false;
    if (!target.vulnerable) {
      bounce(this.particles, at, target.hudColor);
      this.sfx.shieldHit();
      return false;
    }
    if (target.kind === 'meteor') {
      // MeteorField rolls crits and reports the landed hit, which applies the cards.
      this.field.damage(target as Meteor, amount, at);
      return true;
    }
    const landed = rollDamage(amount, this.stats()).amount;
    target.hp -= landed;
    if (target.kind === 'boss') {
      const part = target as BossPart;
      part.flashHit();
      if (part.hp <= 0) this.destroy(part, true);
      else {
        this.sfx.hitTick(at);
        const color = new THREE.Color(part.hudColor);
        for (let i = 0; i < 8; i++) this.particles.spawn(at, new THREE.Vector3().randomDirection().multiplyScalar(5), color, 0.12, 0.3, 2);
      }
    } else {
      this.destroy(target as BossProjectile, true);
    }
    if (this.effectDepth === 0) this.afterHit(target, at, landed);
    return true;
  }

  /** Remove a target with the right effects and callbacks. */
  destroy(target: Target, byPlayer: boolean) {
    if (target.dead) return;
    if (target.kind === 'meteor') {
      this.field.destroy(target as Meteor, byPlayer);
      return;
    }
    const color = new THREE.Color(target.hudColor);
    explode(this.particles, target.position, target.kind === 'boss' ? (target as BossPart).radius : 0.3, color);
    this.sfx.explosion(target.kind === 'boss' ? 1 : 0.4, target.position);
    if (target.kind === 'boss' && this.boss) {
      // Boss.killPart marks the part dead and advances the phase / defeat events.
      this.boss.killPart(target as BossPart);
    } else {
      target.dead = true;
    }
    if (target.kind === 'projectile') (target as BossProjectile).dispose(this.scene);
  }

  /** Spawn a boss in front of the player. Only one boss is active at a time. */
  spawnBoss(id: BossId, hpMul: number, position: THREE.Vector3): Boss {
    if (this.boss && !this.boss.dead) return this.boss;
    const boss = new Boss(BOSSES[id], hpMul, position, this.scene, {
      onPartDestroyed: part => {
        explode(this.particles, part.position, part.radius, new THREE.Color(part.hudColor));
        this.sfx.explosion(part.radius, part.position);
      },
      onProjectileImpact: orb => this.events.onProjectileImpact(orb),
      onMinions: count => this.events.onMinions(count),
      onRam: damage => this.events.onRam(damage),
      onPhase: phase => this.events.onBossPhase(phase),
      onDefeated: () => {
        const dead = this.boss;
        if (!dead) return;
        this.sfx.explosion(2, dead.position);
        this.events.onBossDefeated(dead);
      },
    });
    this.boss = boss;
    this.events.onBossSpawned(boss);
    return boss;
  }

  update(dt: number, time: number) {
    this.field.update(dt, time);
    if (this.boss?.dead) {
      this.boss.dispose(this.scene);
      this.boss = null;
    } else if (this.boss) {
      this.boss.update(dt, time, this.particles);
    }
  }

  scaleAllSpeeds(factor: number) {
    this.field.scaleAllSpeeds(factor);
  }

  clear() {
    this.field.clear();
    if (this.boss) this.boss.dispose(this.scene);
    this.boss = null;
  }

  private afterHit(source: Target, at: THREE.Vector3, amount: number) {
    if (this.effectDepth > 0) return;
    this.effectDepth++;
    try {
      applyHitEffects({
        source, at, amount, stats: this.stats(), targets: this.targets,
        particles: this.particles, sfx: this.sfx,
        damage: (target, hitAmount, point) => this.damage(target, hitAmount, point),
      });
    } finally {
      this.effectDepth--;
    }
  }
}
