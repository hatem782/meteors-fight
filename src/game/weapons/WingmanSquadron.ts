import * as THREE from 'three';
import { DEG, GAME } from '../../config/constants';
import type { UpgradeStats } from '../../config/upgrades';
import { damp } from '../../utils/math';
import type { Sfx } from '../audio/Sfx';
import { createGlowSprite } from '../engine/assets';
import type { Meteor } from '../meteors/Meteor';
import type { MeteorField } from '../meteors/MeteorField';
import type { BoltPool } from './BoltPool';
import { leadPoint } from './targeting';

interface Wingman {
  group: THREE.Group;
  index: number;
  cooldown: number;
  target: Meteor | null;
}

export interface WingmanContext {
  active: boolean;
  field: MeteorField;
  bolts: BoltPool;
  stats: UpgradeStats;
  /** centre + width of the spawn arc: wingmen patrol inside it */
  frontHeading: number;
  spawnArcH: number;
}

const RANGE = 85;
const lookHelper = new THREE.Object3D();
const aim = new THREE.Vector3();
const dir = new THREE.Vector3();

/**
 * "Wingman Ship" upgrade: small fighters flying 4–5 m around the player. They patrol the
 * spawn arc (or circle you in 360° mode), turn toward the most urgent meteor and shoot
 * green bolts at it.
 */
export class WingmanSquadron {
  private readonly ships: Wingman[] = [];
  private readonly bodyMat = new THREE.MeshStandardMaterial({ color: 0xc8d4e0, metalness: 0.7, roughness: 0.3 });
  private readonly lightMat = new THREE.MeshStandardMaterial({ color: 0x5cff7a, emissive: 0x2cff5a, emissiveIntensity: 1 });

  constructor(private readonly scene: THREE.Scene, private readonly sfx: Sfx) {}

  get count() {
    return this.ships.length;
  }

  /** World positions, for the radar. */
  get positions(): THREE.Vector3[] {
    return this.ships.map(s => s.group.position);
  }

  add() {
    const group = this.buildShip();
    group.position.set(0, 0.5, -4);
    this.scene.add(group);
    this.ships.push({ group, index: this.ships.length, cooldown: Math.random() * 0.5, target: null });
  }

  clear() {
    for (const s of this.ships) this.scene.remove(s.group);
    this.ships.length = 0;
  }

  update(dt: number, time: number, ctx: WingmanContext) {
    const n = this.ships.length;
    for (const ship of this.ships) {
      const heading = this.patrolHeading(ship.index, n, time, ctx);
      const radius = 4 + ship.index * 0.7;
      const pos = ship.group.position;
      pos.set(Math.sin(heading) * radius, 0.4 + 0.3 * Math.sin(time * 1.3 + ship.index), -Math.cos(heading) * radius);

      if (!ship.target || ship.target.dead || ship.target.position.distanceTo(pos) > RANGE) {
        ship.target = ctx.active ? ctx.field.mostUrgent() : null;
      }

      // face the target (or fly forward along the patrol path)
      lookHelper.position.copy(pos);
      if (ship.target) lookHelper.lookAt(ship.target.position);
      else lookHelper.lookAt(Math.sin(heading + 0.5) * radius, pos.y, -Math.cos(heading + 0.5) * radius);
      ship.group.quaternion.slerp(lookHelper.quaternion, damp(6, dt));

      ship.cooldown -= dt;
      if (ctx.active && ship.target && ship.cooldown <= 0) {
        ship.cooldown = GAME.wingmanFireInterval / Math.sqrt(ctx.stats.fireRateMul);
        const speed = GAME.boltSpeed * 0.8 * ctx.stats.boltSpeedMul;
        leadPoint(ship.target, pos, speed, aim);
        const damage = 1 + Math.floor((ctx.stats.boltDamage - 1) / 2);
        ctx.bolts.fire(pos, dir.subVectors(aim, pos).normalize(), 'wingman', damage, 0, speed);
        this.sfx.wingmanShot(pos);
      }
    }
  }

  private patrolHeading(index: number, count: number, time: number, ctx: WingmanContext) {
    if (ctx.spawnArcH >= 360) return index * ((Math.PI * 2) / count) + time * 0.25;
    const halfArc = Math.min((ctx.spawnArcH * DEG) / 2, Math.PI);
    return ctx.frontHeading + Math.sin(time * 0.35 + index * 2.1) * halfArc * 0.7;
  }

  /** Small fighter, nose along +Z (so Object3D.lookAt points it at targets). */
  private buildShip(): THREE.Group {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.55, 8).rotateX(Math.PI / 2), this.bodyMat));
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.025, 0.18), this.bodyMat);
    wing.position.z = -0.08;
    g.add(wing);
    for (const side of [-1, 1]) {
      const light = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.16), this.lightMat);
      light.position.set(side * 0.35, 0.03, -0.08);
      g.add(light);
    }
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.14), this.bodyMat);
    fin.position.set(0, 0.08, -0.2);
    g.add(fin);
    const engine = createGlowSprite(0x5cff9a, 0.45);
    engine.position.z = -0.32;
    g.add(engine);
    return g;
  }
}
