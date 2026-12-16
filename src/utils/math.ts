import * as THREE from 'three';

export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
export const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Frame-rate independent smoothing factor: `x += (target - x) * damp(rate, dt)`. */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** Pick a value from `[value, weight]` pairs. */
export function weightedPick<T>(entries: readonly (readonly [T, number])[]): T {
  let t = Math.random() * entries.reduce((sum, e) => sum + e[1], 0);
  for (const [value, weight] of entries) if ((t -= weight) <= 0) return value;
  return entries[entries.length - 1][0];
}

/** Smallest signed difference between two angles, in -PI..PI. */
export const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const _fwd = new THREE.Vector3();
/**
 * Compass-style heading of an orientation: 0 = looking down -Z, positive = turned right (+X).
 * Every "front"/"spawn arc" angle in the game uses this convention.
 */
export function headingOf(q: THREE.Quaternion): number {
  _fwd.set(0, 0, -1).applyQuaternion(q);
  return Math.atan2(_fwd.x, -_fwd.z);
}

/** Unit vector for a heading (see `headingOf`) and an elevation above the horizon. */
export function directionFrom(heading: number, elevation: number, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(Math.cos(elevation) * Math.sin(heading), Math.sin(elevation), -Math.cos(elevation) * Math.cos(heading));
}

const _seg = new THREE.Vector3();
const _toCenter = new THREE.Vector3();
/**
 * Does the segment p0→p1 pass within `radius` of `center`? Used for fast projectiles so
 * they can't tunnel through a meteor between two frames. Writes the closest point to `out`.
 */
export function segmentHitsSphere(p0: THREE.Vector3, p1: THREE.Vector3, center: THREE.Vector3, radius: number, out: THREE.Vector3): boolean {
  _seg.subVectors(p1, p0);
  _toCenter.subVectors(center, p0);
  const t = clamp(_toCenter.dot(_seg) / Math.max(_seg.lengthSq(), 1e-9), 0, 1);
  out.copy(p0).addScaledVector(_seg, t);
  return out.distanceToSquared(center) <= radius * radius;
}
