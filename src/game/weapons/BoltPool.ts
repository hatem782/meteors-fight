import * as THREE from 'three';
import { clamp, segmentHitsSphere } from '../../utils/math';
import type { Battlefield } from '../combat/Battlefield';

export type BoltKind = 'player' | 'wingman';

interface Bolt {
  group: THREE.Group;
  outer: THREE.Mesh;
  pos: THREE.Vector3;
  prev: THREE.Vector3;
  dir: THREE.Vector3;
  speed: number;
  life: number;
  travelled: number;
  damage: number;
  pierceLeft: number;
  /** meteors already hit, so a piercing bolt hits each meteor once */
  hits: Set<number>;
}

const AX_Z = new THREE.Vector3(0, 0, 1);
const BOLT_LENGTH = 1.5;
/** every bolt flies at most this far (metres) */
const MAX_RANGE = 100;
const hitPoint = new THREE.Vector3();

/**
 * Pooled laser bolts (player = cyan, wingman = green). Collision uses segment-vs-sphere
 * between the previous and current position, so fast bolts never skip a meteor.
 */
export class BoltPool {
  private readonly bolts: Bolt[] = [];
  private cursor = 0;
  private readonly materials: Record<BoltKind, THREE.Material>;

  constructor(scene: THREE.Scene, size = 160) {
    const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } as const;
    this.materials = {
      player: new THREE.MeshBasicMaterial({ color: 0x22e6ff, opacity: 0.45, ...additive }),
      wingman: new THREE.MeshBasicMaterial({ color: 0x5cff7a, opacity: 0.5, ...additive }),
    };
    const core = new THREE.MeshBasicMaterial({ color: 0xeaffff, ...additive });
    const outerGeo = new THREE.BoxGeometry(0.11, 0.11, BOLT_LENGTH);
    const coreGeo = new THREE.BoxGeometry(0.035, 0.035, BOLT_LENGTH + 0.1);

    for (let i = 0; i < size; i++) {
      const outer = new THREE.Mesh(outerGeo, this.materials.player);
      const group = new THREE.Group();
      group.add(outer, new THREE.Mesh(coreGeo, core));
      group.visible = false;
      scene.add(group);
      this.bolts.push({
        group, outer, pos: new THREE.Vector3(), prev: new THREE.Vector3(), dir: new THREE.Vector3(),
        speed: 0, life: 0, travelled: 0, damage: 1, pierceLeft: 0, hits: new Set(),
      });
    }
  }

  get activeCount() {
    return this.bolts.filter(b => b.life > 0).length;
  }

  fire(from: THREE.Vector3, direction: THREE.Vector3, kind: BoltKind, damage: number, pierce: number, speed: number) {
    const bolt = this.takeFree();
    bolt.pos.copy(from);
    bolt.dir.copy(direction);
    bolt.speed = speed;
    bolt.life = MAX_RANGE / speed;
    bolt.travelled = 0;
    bolt.damage = damage;
    bolt.pierceLeft = pierce;
    bolt.hits.clear();
    bolt.outer.material = this.materials[kind];
    bolt.group.quaternion.setFromUnitVectors(AX_Z, direction);
    bolt.group.visible = true;
  }

  /** Move bolts; when `collide` is true, hit any target on the battlefield (meteors, boss parts, boss orbs). */
  update(dt: number, field: Battlefield, collide: boolean) {
    for (const b of this.bolts) {
      if (b.life <= 0) continue;
      b.life -= dt;
      if (b.life <= 0) { this.kill(b); continue; }
      b.prev.copy(b.pos);
      b.pos.addScaledVector(b.dir, b.speed * dt);
      b.travelled += b.speed * dt;

      if (collide) {
        for (const m of field.targets) {
          if (m.dead || b.hits.has(m.id)) continue;
          if (segmentHitsSphere(b.prev, b.pos, m.position, m.radius * 1.1 + 0.12, hitPoint)) {
            b.hits.add(m.id);
            field.damage(m, b.damage, hitPoint);
            if (b.pierceLeft-- <= 0) { this.kill(b); break; }
          }
        }
      }
      if (b.life > 0) {
        // grow from the muzzle so the bolt doesn't poke out behind the camera
        const s = clamp(b.travelled / BOLT_LENGTH, 0.05, 1);
        b.group.scale.set(1, 1, s);
        b.group.position.copy(b.pos).addScaledVector(b.dir, (-BOLT_LENGTH / 2) * s);
      }
    }
  }

  private kill(b: Bolt) {
    b.life = 0;
    b.group.visible = false;
  }

  private takeFree(): Bolt {
    for (let k = 0; k < this.bolts.length; k++) {
      const i = (this.cursor + k) % this.bolts.length;
      if (this.bolts[i].life <= 0) { this.cursor = (i + 1) % this.bolts.length; return this.bolts[i]; }
    }
    const oldest = this.bolts[this.cursor]; // pool exhausted: recycle
    this.cursor = (this.cursor + 1) % this.bolts.length;
    return oldest;
  }
}
