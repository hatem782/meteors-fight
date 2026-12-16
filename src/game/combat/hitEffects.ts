import * as THREE from 'three';
import type { RunStats } from '../../config/upgrades';
import { rand } from '../../utils/math';
import type { Sfx } from '../audio/Sfx';
import { sparks } from '../effects/explosions';
import type { Particles } from '../engine/Particles';
import type { Target } from './Target';

const BLAST = new THREE.Color(0xffa33a);
const ARC = new THREE.Color(0x8fe8ff);
const tmpVel = new THREE.Vector3();
const tmpStep = new THREE.Vector3();

export interface DamageRoll {
  amount: number;
  crit: boolean;
}

/** Critical hits multiply damage and ignore armour (handled by the caller). */
export function rollDamage(amount: number, stats: RunStats): DamageRoll {
  const crit = stats.critChance > 0 && Math.random() < stats.critChance;
  return { amount: crit ? amount * stats.critMul : amount, crit };
}

export interface HitFxContext {
  source: Target;
  at: THREE.Vector3;
  /** damage that actually landed, after crits and armour */
  amount: number;
  stats: RunStats;
  targets: readonly Target[];
  particles: Particles;
  sfx: Sfx;
  /** secondary damage; the caller suppresses further effects to avoid chains */
  damage(target: Target, amount: number, at: THREE.Vector3): void;
}

/** Hits bounce harmlessly off a shielded boss part. */
export function bounce(particles: Particles, at: THREE.Vector3, color: string) {
  sparks(particles, at, new THREE.Color(color), 12);
}

/** Draw a short zig-zag of particles between two targets. */
function arc(particles: Particles, from: THREE.Vector3, to: THREE.Vector3) {
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    tmpStep.lerpVectors(from, to, i / steps);
    if (i > 0 && i < steps) tmpStep.addScaledVector(tmpVel.randomDirection(), from.distanceTo(to) * 0.05);
    particles.spawn(tmpStep, null, ARC, 0.14, 0.22, 2);
  }
}

/**
 * Extra on-hit effects from upgrade cards: explosive splash, chain lightning and
 * cryo slow. The primary hit has already landed when this is called.
 */
export function applyHitEffects(ctx: HitFxContext) {
  const { source, at, amount, stats, targets, particles, damage } = ctx;
  if (stats.splashRadius > 0) {
    for (let i = 0; i < 12; i++) {
      particles.spawn(at, tmpVel.randomDirection().multiplyScalar(rand(3, 9)), BLAST, 0.22, rand(0.25, 0.5), 2);
    }
    for (const target of targets) {
      if (target === source || target.dead || !target.vulnerable) continue;
      if (target.position.distanceTo(at) > stats.splashRadius) continue;
      damage(target, Math.max(0.5, amount * 0.5), target.position);
    }
  }
  if (stats.chain > 0) {
    const nearby = targets
      .filter(t => t !== source && !t.dead && t.vulnerable && t.position.distanceTo(source.position) < 12)
      .sort((a, b) => a.position.distanceToSquared(source.position) - b.position.distanceToSquared(source.position))
      .slice(0, stats.chain);
    for (const target of nearby) {
      arc(particles, source.position, target.position);
      damage(target, Math.max(0.5, amount * 0.6), target.position);
    }
  }
  // Meteor is the only target that can be frozen; boss parts and orbs just spark.
  if (stats.freeze > 0 && 'freeze' in source) source.freeze(stats.freeze);
}
