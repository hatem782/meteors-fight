import * as THREE from 'three';
import { GAME } from '../../config/constants';
import { newTargetId, type TargetBase } from '../combat/Target';
import { createGlowSprite } from '../engine/assets';
import { createBodyMaterial, createGlowMaterial, createRockMeshes, models } from '../engine/ModelLibrary';
import type { Particles } from '../engine/Particles';

const ORB_COLOR = 0xff7a3d;
const tmpVel = new THREE.Vector3();

/** A shootable energy orb fired by a turret (or by the exposed core). */
export class BossProjectile implements TargetBase {
  readonly kind = 'projectile' as const;
  readonly id = newTargetId();
  readonly group = new THREE.Group();
  readonly position = this.group.position;
  readonly velocity = new THREE.Vector3();
  readonly radius = 0.38;
  readonly maxHp = 1;
  readonly hudColor = '#ff9a2a';
  readonly vulnerable = true;
  hp = 1;
  dead = false;
  readonly damage: number;

  private readonly body: THREE.MeshStandardMaterial;
  private readonly glowMat: THREE.MeshStandardMaterial;
  private readonly glow: THREE.Sprite;
  private readonly ownGeo: THREE.BufferGeometry | null = null;

  constructor(from: THREE.Vector3, velocity: THREE.Vector3, damage: number, useModels: boolean, color = ORB_COLOR) {
    this.position.copy(from);
    this.velocity.copy(velocity);
    this.damage = damage;
    this.body = createBodyMaterial(false);
    this.body.color.setHex(color);
    this.glowMat = createGlowMaterial();
    this.glowMat.color.setHex(color);
    this.glowMat.emissive.setHex(color);
    const shape = useModels ? models.rock('gem_2') : null;
    if (shape) {
      const meshes = createRockMeshes(shape, this.body, this.glowMat);
      meshes.scale.setScalar((this.radius * 1.4) / shape.radius);
      this.group.add(meshes);
    } else {
      const geo = new THREE.IcosahedronGeometry(this.radius * 1.2, 1);
      this.ownGeo = geo;
      this.group.add(new THREE.Mesh(geo, this.body));
    }
    this.glow = createGlowSprite(color, this.radius * 7, 0.8);
    this.group.add(this.glow);
  }

  get eta(): number {
    return Math.max(0, (this.position.length() - GAME.playerHitRadius) / Math.max(0.01, this.velocity.length()));
  }

  update(dt: number, time: number, particles: Particles): boolean {
    this.position.addScaledVector(this.velocity, dt);
    this.group.rotation.y += dt * 2.5;
    this.group.rotation.x += dt * 1.5;
    this.glow.material.opacity = 0.7 + 0.2 * Math.sin(time * 8 + this.id);
    particles.spawnDecor(this.position, tmpVel.randomDirection().multiplyScalar(-0.5), this.glowMat.emissive, 0.22, 0.35, 2);
    return this.position.length() <= GAME.playerHitRadius + this.radius;
  }

  flashHit() {
    this.glow.material.opacity = 1;
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.group);
    this.body.dispose();
    this.glowMat.dispose();
    this.glow.material.dispose();
    this.ownGeo?.dispose();
  }
}

/** Owns the live orbs of one boss. */
export class BossProjectiles {
  readonly orbs: BossProjectile[] = [];

  constructor(private readonly scene: THREE.Scene) {}

  get targets(): readonly BossProjectile[] {
    return this.orbs;
  }

  spawn(from: THREE.Vector3, velocity: THREE.Vector3, damage: number, useModels: boolean, color = ORB_COLOR): BossProjectile {
    const orb = new BossProjectile(from, velocity, damage, useModels, color);
    this.scene.add(orb.group);
    this.orbs.push(orb);
    return orb;
  }

  /** Moves every orb; `onImpact` is called for the ones that reach the player. */
  update(dt: number, time: number, particles: Particles, onImpact: (orb: BossProjectile) => void) {
    for (const orb of this.orbs) {
      if (orb.dead) continue;
      const reachedPlayer = orb.update(dt, time, particles);
      if (reachedPlayer || orb.position.length() > GAME.radarRange * 2) {
        orb.dead = true;
        if (reachedPlayer) onImpact(orb);
        orb.dispose(this.scene);
      }
    }
    this.orbs.splice(0, this.orbs.length, ...this.orbs.filter(o => !o.dead));
  }

  clear() {
    for (const orb of this.orbs) orb.dispose(this.scene);
    this.orbs.length = 0;
  }
}
