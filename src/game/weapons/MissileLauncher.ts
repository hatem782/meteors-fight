import * as THREE from 'three';
import type { RunStats as UpgradeStats } from '../../config/upgrades';
import { damp, rand } from '../../utils/math';
import type { Sfx } from '../audio/Sfx';
import { createGlowSprite } from '../engine/assets';
import type { Particles } from '../engine/Particles';
import { explode } from '../effects/explosions';
import type { Meteor } from '../meteors/Meteor';
import type { MeteorField } from '../meteors/MeteorField';

interface Missile {
  group: THREE.Group;
  velocity: THREE.Vector3;
  target: Meteor | null;
  life: number;
  trail: number;
}

const SPEED = 34;
const TURN_RATE = 3.5;
const SMOKE = new THREE.Color(1, 0.55, 0.2);
const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

export interface MissileContext {
  active: boolean;
  stats: UpgradeStats;
  field: MeteorField;
  camera: THREE.Camera;
}

/**
 * "Auto Missiles" upgrade: periodically launches homing missiles at the most urgent threats
 * (spreading them over different meteors). Each missile explodes with a small area blast.
 * Level n → interval shortens, more missiles per salvo, bigger damage/blast.
 */
export class MissileLauncher {
  private readonly missiles: Missile[] = [];
  private salvoTimer = 2;

  constructor(scene: THREE.Scene, private readonly particles: Particles, private readonly sfx: Sfx) {
    const body = new THREE.ConeGeometry(0.06, 0.3, 8).rotateX(Math.PI / 2); // nose points +Z
    const material = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.6, roughness: 0.3, emissive: 0xff5500, emissiveIntensity: 0.3 });
    for (let i = 0; i < 24; i++) {
      const group = new THREE.Group();
      group.add(new THREE.Mesh(body, material));
      const exhaust = createGlowSprite(0xff8a30, 0.4);
      exhaust.position.z = -0.2;
      group.add(exhaust);
      group.visible = false;
      scene.add(group);
      this.missiles.push({ group, velocity: new THREE.Vector3(), target: null, life: 0, trail: 0 });
    }
  }

  get activeCount() {
    return this.missiles.filter(m => m.life > 0).length;
  }

  reset() {
    this.salvoTimer = 2;
    for (const m of this.missiles) this.kill(m);
  }

  update(dt: number, ctx: MissileContext) {
    const level = ctx.stats.autoRocketLevel;
    if (ctx.active && level > 0 && ctx.field.alive.length) {
      this.salvoTimer -= dt;
      if (this.salvoTimer <= 0) {
        this.salvoTimer = 3.5 / (1 + 0.3 * (level - 1));
        this.launchSalvo(1 + Math.floor(level / 2), ctx);
      }
    }
    for (const m of this.missiles) if (m.life > 0) this.fly(m, dt, ctx);
  }

  private launchSalvo(count: number, ctx: MissileContext) {
    const claimed = new Set(this.missiles.filter(m => m.life > 0 && m.target).map(m => m.target!));
    for (let k = 0; k < count; k++) {
      const missile = this.missiles.find(m => m.life <= 0);
      const target = ctx.field.mostUrgent(claimed) ?? ctx.field.mostUrgent();
      if (!missile || !target) return;
      claimed.add(target);
      missile.target = target;
      missile.life = 9;
      missile.trail = 0;
      missile.group.visible = true;
      // launch from just below the phone, then pop upward before homing in
      missile.group.position.set(rand(-0.6, 0.6), -0.5, rand(-0.2, 0.2)).applyQuaternion(ctx.camera.quaternion);
      missile.velocity.copy(target.position).sub(missile.group.position).normalize().multiplyScalar(6)
        .add(tmp.set(rand(-3, 3), rand(3, 6), rand(-3, 3)));
      this.sfx.missileLaunch(missile.group.position);
    }
  }

  private fly(m: Missile, dt: number, ctx: MissileContext) {
    m.life -= dt;
    if (!m.target || m.target.dead) m.target = ctx.field.mostUrgent();
    if (m.life <= 0 || !m.target) { this.kill(m); return; }

    const pos = m.group.position;
    m.velocity.lerp(tmp.copy(m.target.position).sub(pos).normalize().multiplyScalar(SPEED), damp(TURN_RATE, dt));
    pos.addScaledVector(m.velocity, dt);
    m.group.lookAt(tmp2.copy(pos).add(m.velocity));

    m.trail += dt * 60;
    while (m.trail > 1) {
      m.trail -= 1;
      this.particles.spawn(pos, tmp.set(rand(-0.3, 0.3), rand(-0.3, 0.3), rand(-0.3, 0.3)), SMOKE, 0.25, 0.5, 1, 1.5);
    }

    if (pos.distanceTo(m.target.position) < m.target.radius + 0.4) this.detonate(m, ctx);
  }

  private detonate(m: Missile, ctx: MissileContext) {
    const level = ctx.stats.autoRocketLevel;
    const at = m.group.position.clone();
    explode(this.particles, at, 0.6, SMOKE);
    this.sfx.explosion(0.5, at);
    if (m.target) ctx.field.damage(m.target, 2 + level, at);
    const blast = 2.5 + level * 0.4;
    for (const other of ctx.field.alive) {
      if (!other.dead && other.position.distanceTo(at) < blast) ctx.field.damage(other, 1, other.position);
    }
    this.kill(m);
  }

  private kill(m: Missile) {
    m.life = 0;
    m.target = null;
    m.group.visible = false;
  }
}
