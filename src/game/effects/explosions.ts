import * as THREE from 'three';
import { rand } from '../../utils/math';
import type { Particles } from '../engine/Particles';

const WHITE = new THREE.Color(1, 1, 0.92);
const FIRE = new THREE.Color(1, 0.45, 0.1);
const SPARK = new THREE.Color(0xfff2b0);
const tmpColor = new THREE.Color();
const tmpVel = new THREE.Vector3();

/** Flash + fireball + fast sparks. `radius` scales everything. */
export function explode(particles: Particles, at: THREE.Vector3, radius: number, color: THREE.Color = FIRE) {
  particles.spawn(at, null, WHITE, radius * 6, 0.18, 0, 1);
  const count = Math.round(30 + radius * 50);
  for (let i = 0; i < count; i++) {
    tmpVel.randomDirection().multiplyScalar(rand(2, 8) * (0.6 + radius * 0.6));
    tmpColor.copy(WHITE).lerp(i % 3 ? color : FIRE, 0.4 + Math.random() * 0.6);
    particles.spawn(at, tmpVel, tmpColor, radius * rand(0.4, 1.1), rand(0.4, 1.1), 2.2, 1.2);
  }
  for (let i = 0; i < count / 2; i++) {
    tmpVel.randomDirection().multiplyScalar(rand(10, 20));
    particles.spawn(at, tmpVel, SPARK, 0.09, rand(0.3, 0.6), 1);
  }
}

/** Small burst where a bolt hits but doesn't destroy. */
export function sparks(particles: Particles, at: THREE.Vector3, color: THREE.Color, count = 8) {
  for (let i = 0; i < count; i++) {
    tmpVel.randomDirection().multiplyScalar(rand(3, 8));
    particles.spawn(at, tmpVel, i % 2 ? color : WHITE, 0.12, rand(0.2, 0.4), 2);
  }
}
