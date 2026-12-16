import type * as THREE from 'three';
import type { BossPart } from '../boss/BossPart';
import type { BossProjectile } from '../boss/BossProjectiles';
import type { Meteor } from '../meteors/Meteor';

/**
 * Anything weapons can shoot. Every weapon, escort and HUD element works with
 * `Target`, so a new enemy type only has to implement `TargetBase` and be added
 * to the union below and to `Battlefield`.
 */
export interface TargetBase {
  readonly id: number;
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly radius: number;
  readonly dead: boolean;
  /** seconds until it hits the player; Infinity when it isn't flying at you */
  readonly eta: number;
  readonly hp: number;
  readonly maxHp: number;
  /** colour used for HUD brackets, labels and radar dots */
  readonly hudColor: string;
  /** false while shielded: hits bounce off */
  readonly vulnerable: boolean;
}

/** Every shootable thing in the world: meteors, boss parts and boss orbs. */
export type Target = Meteor | BossPart | BossProjectile;

let nextId = 1;
/** Unique id shared by every target type (used e.g. by piercing bolts to hit each target once). */
export const newTargetId = () => nextId++;
