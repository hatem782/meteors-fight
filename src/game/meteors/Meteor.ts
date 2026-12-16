import * as THREE from 'three';
import { GAME } from '../../config/constants';
import { tierForHp, type ColorTier, type MeteorType } from '../../config/meteors';
import { rand } from '../../utils/math';
import { newTargetId, type TargetBase } from '../combat/Target';
import { createGlowSprite, randomRockGeometry } from '../engine/assets';
import { createBodyMaterial, createGlowMaterial, createRockMeshes, models } from '../engine/ModelLibrary';
import type { Particles } from '../engine/Particles';

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);
const ICE = new THREE.Color(0x9fe8ff);
const tmpColor = new THREE.Color();
const tmpDir = new THREE.Vector3();
const tmpPos = new THREE.Vector3();
const tmpVel = new THREE.Vector3();
const tmpJitter = new THREE.Vector3();

export interface MeteorSpawn {
  type: MeteorType;
  /** colour tier = starting hit points (1..9) */
  tier: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
}

/**
 * One meteor: a Unity rock model (or a procedural rock) + an additive glow sprite,
 * flying in a straight line toward the player (comets also weave sideways).
 *
 * Its colour always matches its hits left (see config/meteors.ts TIERS).
 * `base` is the straight-line path; `position` = base + weave offset.
 */
export class Meteor implements TargetBase {
  readonly kind = 'meteor' as const;
  readonly id = newTargetId();
  readonly type: MeteorType;
  readonly group = new THREE.Group();
  readonly radius: number;
  readonly maxHp: number;
  readonly base: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly vulnerable = true;
  speed: number;
  hp: number;
  tier!: ColorTier;
  dead = false;

  private readonly body: THREE.MeshStandardMaterial;
  private readonly glowMat: THREE.MeshStandardMaterial;
  private readonly shape: THREE.Object3D;
  private readonly glow: THREE.Sprite;
  private readonly spinAxis = new THREE.Vector3().randomDirection();
  private readonly spinSpeed = rand(0.5, 2);
  private readonly weaveSide: THREE.Vector3;
  private readonly weavePhase = rand(0, Math.PI * 2);
  private readonly weaveAmplitude: number;
  private flash = 0;
  private trailAccumulator = 0;
  /** cryo rounds: seconds left slowed */
  private slowTimer = 0;

  constructor({ type, tier, position, velocity }: MeteorSpawn, useModels: boolean) {
    this.type = type;
    this.radius = type.radius;
    this.hp = this.maxHp = tier;
    this.base = position.clone();
    this.velocity = velocity.clone();
    this.speed = velocity.length();

    const shape = useModels ? models.rock(type.models[Math.floor(Math.random() * type.models.length)]) : null;
    this.body = createBodyMaterial(!!shape?.body?.attributes.color);
    this.glowMat = createGlowMaterial();
    if (shape) {
      this.shape = createRockMeshes(shape, this.body, this.glowMat);
      this.shape.scale.setScalar((this.radius / shape.radius) * rand(0.9, 1.1));
    } else {
      this.shape = new THREE.Mesh(randomRockGeometry(), this.body);
      this.shape.scale.set(this.radius * rand(0.85, 1.15), this.radius * rand(0.85, 1.15), this.radius * rand(0.85, 1.15));
    }
    this.shape.quaternion.random();
    this.glow = createGlowSprite(0xffffff, this.radius * 6);
    this.group.add(this.glow, this.shape);
    this.group.position.copy(position);

    this.weaveSide = new THREE.Vector3().crossVectors(velocity, WORLD_UP);
    if (this.weaveSide.lengthSq() < 1e-4) this.weaveSide.set(1, 0, 0);
    this.weaveSide.normalize();
    this.weaveAmplitude = type.weaves ? rand(1.5, 3) : 0;

    this.repaint();
  }

  get position(): THREE.Vector3 {
    return this.group.position;
  }

  get hudColor(): string {
    return this.tier.css;
  }

  /** Current speed including cryo slow-down. */
  get effectiveSpeed(): number {
    return this.speed * (this.slowTimer > 0 ? 0.45 : 1);
  }

  /** Seconds until it reaches the player. */
  get eta(): number {
    return Math.max(0, (this.base.length() - GAME.playerHitRadius) / Math.max(0.01, this.effectiveSpeed));
  }

  get reachedPlayer(): boolean {
    return this.base.length() < GAME.playerHitRadius + this.radius * 0.3;
  }

  get frozen(): boolean {
    return this.slowTimer > 0;
  }

  /** Colour always matches the current hits left. */
  repaint() {
    const t = tierForHp(this.hp);
    this.tier = t;
    this.body.color.setHex(t.body);
    this.body.emissive.setHex(t.emissive);
    this.body.emissiveIntensity = t.emissiveIntensity;
    this.glowMat.color.setHex(t.glow);
    this.glowMat.emissive.setHex(t.glow);
    this.glow.material.color.setHex(t.glow);
  }

  /** Brief bright flash when hit. */
  flashHit() {
    this.flash = 1;
  }

  /** Cryo rounds: slow down for `seconds`. */
  freeze(seconds: number) {
    this.slowTimer = Math.max(this.slowTimer, seconds);
  }

  scaleSpeed(factor: number) {
    this.velocity.multiplyScalar(factor);
    this.speed *= factor;
  }

  update(dt: number, time: number, particles: Particles) {
    if (this.slowTimer > 0) this.slowTimer -= dt;
    const slow = this.slowTimer > 0 ? 0.45 : 1;
    this.base.addScaledVector(this.velocity, dt * slow);
    this.position.copy(this.base);
    if (this.weaveAmplitude) {
      // weave fades out close to the player so comets still hit you
      const fade = Math.min(1, this.base.length() / 10);
      this.position.addScaledVector(this.weaveSide, Math.sin(time * 2.4 + this.weavePhase) * this.weaveAmplitude * fade);
    }
    this.shape.rotateOnAxis(this.spinAxis, this.spinSpeed * dt * slow);

    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4);
    this.body.emissiveIntensity = this.tier.emissiveIntensity + this.flash * 2.5;
    this.glowMat.emissiveIntensity = 1.2 + this.flash * 2 + 0.3 * Math.sin(time * 6 + this.weavePhase);
    // slow shimmer so they look like they're shining; icy blue while frozen
    this.glow.material.color.setHex(this.tier.glow);
    if (this.slowTimer > 0) this.glow.material.color.lerp(ICE, 0.7);
    this.glow.material.opacity = this.tier.glowOpacity * (0.85 + 0.15 * Math.sin(time * 5 + this.weavePhase));

    this.emitTrail(dt, particles);
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.group);
    this.body.dispose();
    this.glowMat.dispose();
    this.glow.material.dispose();
  }

  private emitTrail(dt: number, particles: Particles) {
    this.trailAccumulator += dt * (14 + this.radius * 12);
    tmpDir.copy(this.velocity).normalize();
    while (this.trailAccumulator > 1) {
      this.trailAccumulator -= 1;
      tmpPos.copy(this.position).addScaledVector(tmpDir, -this.radius * 0.7).add(tmpJitter.randomDirection().multiplyScalar(this.radius * 0.3));
      tmpVel.copy(tmpDir).multiplyScalar(-rand(0.5, 1.5));
      tmpColor.copy(this.slowTimer > 0 ? ICE : this.tier.glowColor).lerp(WHITE, Math.random() * 0.3);
      particles.spawnDecor(tmpPos, tmpVel, tmpColor, this.radius * rand(0.9, 1.6), rand(0.35, 0.7), 1.5, 0.8);
    }
  }
}
