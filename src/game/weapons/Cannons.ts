import * as THREE from 'three';
import { DEG } from '../../config/constants';
import type { RunStats as UpgradeStats } from '../../config/upgrades';
import { WEAPONS } from '../../config/weapons';
import type { Sfx } from '../audio/Sfx';
import { createGlowSprite } from '../engine/assets';
import type { GunSide, GunTriggers } from '../input/GunTriggers';
import type { Target as Meteor } from '../combat/Target';
import type { BoltPool } from './BoltPool';
import { leadPoint } from './targeting';

interface Cannon {
  root: THREE.Group;
  body: THREE.Group;
  muzzle: THREE.Object3D;
  flash: THREE.Sprite;
  recoil: number;
  flashTime: number;
  cooldown: number;
}

export interface CannonFireContext {
  triggers: GunTriggers;
  canFire: boolean;
  stats: UpgradeStats;
  /** meteor under the crosshair (shots lead it when aim assist is on) */
  target: Meteor | null;
  aimAssist: boolean;
  bolts: BoltPool;
  sfx: Sfx;
}

const muzzleWorld = new THREE.Vector3();
const aimPoint = new THREE.Vector3();
const aimDir = new THREE.Vector3();
const cameraUp = new THREE.Vector3();
const shotDir = new THREE.Vector3();

/**
 * The two cannons. They are children of the camera, so they always sit in the bottom
 * corners of the screen, and each has its own trigger and cooldown.
 */
export class Cannons {
  private readonly cannons: [Cannon, Cannon];

  constructor(private readonly camera: THREE.PerspectiveCamera) {
    this.cannons = [this.build(-1), this.build(1)];
  }

  /** Keep the guns in the screen corners for any aspect ratio / FOV. */
  layout() {
    const z = 0.42;
    const halfH = z * Math.tan((this.camera.fov * DEG) / 2);
    const halfW = halfH * this.camera.aspect;
    const scale = Math.min(1.3, Math.max(0.6, halfW / 0.2));
    this.cannons.forEach((c, i) => {
      c.root.position.set((i === 0 ? -1 : 1) * halfW * 0.62, -halfH * 0.7, -z);
      c.root.scale.setScalar(scale);
    });
  }

  update(dt: number, ctx: CannonFireContext) {
    this.cannons.forEach((cannon, i) => {
      const gun = i as GunSide;
      cannon.cooldown -= dt;
      if (ctx.canFire && ctx.triggers.wantsToFire(gun) && cannon.cooldown <= 0) {
        cannon.cooldown = 1 / (WEAPONS.blaster.fireRate * ctx.stats.fireRateMul);
        ctx.triggers.consumeTap(gun);
        this.fire(gun, ctx);
      }
      if (!ctx.canFire) ctx.triggers.consumeTap(gun);
      // recoil + muzzle flash animation
      cannon.recoil = Math.max(0, cannon.recoil - dt * 12);
      cannon.body.position.z = cannon.recoil * 0.035;
      if (cannon.flashTime > 0) {
        cannon.flashTime -= dt;
        cannon.flash.visible = cannon.flashTime > 0;
      }
    });
  }

  private fire(gun: GunSide, ctx: CannonFireContext) {
    const cannon = this.cannons[gun];
    const speed = WEAPONS.blaster.speed * ctx.stats.projectileSpeedMul;
    cannon.muzzle.getWorldPosition(muzzleWorld);

    // aim where the crosshair points (30 m ahead), or lead the locked target
    if (ctx.target && ctx.aimAssist) leadPoint(ctx.target, muzzleWorld, speed, aimPoint);
    else aimPoint.set(0, 0, -30).applyQuaternion(this.camera.quaternion);
    aimDir.subVectors(aimPoint, muzzleWorld).normalize();

    // multishot: fan the bolts out horizontally (around the camera's up axis)
    cameraUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const count = 1 + ctx.stats.extraProjectiles;
    for (let k = 0; k < count; k++) {
      shotDir.copy(aimDir).applyAxisAngle(cameraUp, (k - (count - 1) / 2) * 2.2 * DEG);
      ctx.bolts.fire(muzzleWorld, shotDir, 'player', WEAPONS.blaster.damage * ctx.stats.damageMul, ctx.stats.pierce, speed);
    }
    cannon.recoil = 1;
    cannon.flashTime = 0.05;
    cannon.flash.visible = true;
    ctx.sfx.laser(gun);
  }

  private build(side: -1 | 1): Cannon {
    const metal = new THREE.MeshStandardMaterial({ color: 0x6c7a89, metalness: 0.8, roughness: 0.35 });
    const accent = new THREE.MeshStandardMaterial({ color: 0x13d6c6, emissive: 0x13d6c6, emissiveIntensity: 0.9 });
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    body.add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.16), metal));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.017, 0.22, 10), metal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = -0.17;
    body.add(barrel);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.01, 0.09), accent);
    stripe.position.y = 0.031;
    body.add(stripe);

    const muzzle = new THREE.Object3D();
    muzzle.position.z = -0.29;
    body.add(muzzle);
    const flash = createGlowSprite(0x9ff6ff, 0.14);
    flash.visible = false;
    muzzle.add(flash);

    root.rotation.set(0.1, side * 0.12, 0); // toe-in toward the crosshair
    this.camera.add(root);
    return { root, body, muzzle, flash, recoil: 0, flashTime: 0, cooldown: 0 };
  }
}
