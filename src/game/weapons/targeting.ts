import * as THREE from 'three';
import { DEG } from '../../config/constants';
import { clamp } from '../../utils/math';
import type { Target as Meteor } from '../combat/Target';

const fwd = new THREE.Vector3();
const dir = new THREE.Vector3();

/**
 * The meteor under the crosshair. With aim assist the cone is wider (≥5°), so you
 * don't need pixel-perfect aim on a phone.
 */
export function findAimTarget(camera: THREE.Camera, meteors: readonly Meteor[], aimAssist: boolean): Meteor | null {
  fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
  let best: Meteor | null = null;
  let bestScore = Infinity;
  for (const m of meteors) {
    if (m.dead) continue;
    const distance = m.position.length();
    const angle = Math.acos(clamp(fwd.dot(dir.copy(m.position).divideScalar(distance)), -1, 1));
    const angularRadius = Math.atan(m.radius / distance);
    const cone = aimAssist ? Math.max(5 * DEG, angularRadius + 2.5 * DEG) : angularRadius + 0.5 * DEG;
    if (angle < cone && angle - angularRadius < bestScore) {
      bestScore = angle - angularRadius;
      best = m;
    }
  }
  return best;
}

/** Where to shoot so a projectile at `speed` meets the meteor (2-step lead estimate). */
export function leadPoint(target: Meteor, from: THREE.Vector3, speed: number, out: THREE.Vector3): THREE.Vector3 {
  let t = target.position.distanceTo(from) / speed;
  out.copy(target.position).addScaledVector(target.velocity, t);
  t = out.distanceTo(from) / speed;
  return out.copy(target.position).addScaledVector(target.velocity, t);
}
