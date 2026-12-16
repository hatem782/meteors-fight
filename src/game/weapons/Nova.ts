import * as THREE from 'three';
import { GAME } from '../../config/constants';
import type { MeteorField } from '../meteors/MeteorField';

/**
 * NOVA: an expanding shockwave sphere centred on the player that destroys every meteor
 * it reaches, whatever its colour.
 */
export class Nova {
  private radius = 0;
  private active = false;
  private readonly material = new THREE.MeshBasicMaterial({
    color: 0xb080ff, wireframe: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  private readonly mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), this.material);

  constructor(scene: THREE.Scene) {
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  get isActive() {
    return this.active;
  }

  trigger() {
    this.active = true;
    this.radius = 0.5;
    this.mesh.visible = true;
  }

  update(dt: number, field: MeteorField) {
    if (!this.active) return;
    this.radius += GAME.novaExpandSpeed * dt;
    this.mesh.scale.setScalar(this.radius);
    this.material.opacity = 0.6 * (1 - this.radius / GAME.novaRadius);
    for (const m of field.alive) if (!m.dead && m.position.length() < this.radius) field.destroy(m, true);
    if (this.radius >= GAME.novaRadius) {
      this.active = false;
      this.mesh.visible = false;
    }
  }
}
