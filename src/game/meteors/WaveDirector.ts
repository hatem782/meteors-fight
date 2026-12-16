import * as THREE from 'three';
import { DEG, GAME } from '../../config/constants';
import { endlessPressure, wavePlan, type WavePlan } from '../../config/levels';
import { MAX_TIER, METEOR_TYPES, type MeteorType, type MeteorTypeId } from '../../config/meteors';
import type { Settings } from '../../state/settingsStore';
import { clamp, directionFrom, rand, weightedPick } from '../../utils/math';
import type { Meteor } from './Meteor';
import type { MeteorField } from './MeteorField';

export interface WaveEvents {
  onWaveStart(wave: number, subtitle: string): void;
  onWaveCleared(wave: number): void;
}

const tmp = new THREE.Vector3();

/**
 * Decides WHAT spawns, WHERE and WHEN.
 *
 * - Waves get longer, denser, faster and unlock darker (tougher) colours.
 * - Spawn positions stay inside the player's chosen spawn area
 *   (horizontal arc around "front", vertical band around eye level).
 * - "front" = the direction the player faced when the first meteor spawned
 *   (or when they pressed "set front here").
 */
export class WaveDirector {
  wave = 0;
  /** heading (radians, see headingOf) the spawn arc is centred on; null until first spawn */
  frontHeading: number | null = null;

  private toSpawn = 0;
  private spawnTimer = 0;
  private interval = 2;
  private clearTimer = -1;
  private paused = false;
  private plan: WavePlan = wavePlan(0, 1);

  constructor(
    private readonly field: MeteorField,
    private readonly currentHeading: () => number,
    private readonly settings: () => Settings,
    private readonly meteorSpeedMul: () => number,
    private readonly events: WaveEvents,
  ) {}

  /** Wave-based speed-up (1.0 at wave 1, +5% per wave). */
  get waveSpeedMul() {
    return this.plan.speedMul;
  }

  reset() {
    this.wave = 0;
    this.toSpawn = 0;
    this.clearTimer = -1;
    this.frontHeading = null;
    this.paused = false;
  }

  startWave(n: number) {
    this.wave = n;
    this.plan = wavePlan(endlessPressure(n), n);
    this.toSpawn = this.plan.count;
    this.interval = this.plan.interval;
    this.spawnTimer = 1.5;
    this.clearTimer = -1;
    this.events.onWaveStart(n, this.plan.intro);
  }

  /** Hold meteor spawning while a boss is fighting (the wave resumes afterwards). */
  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) {
      this.toSpawn = 0;
      this.clearTimer = -1;
    }
  }

  /** Minions launched by the Hive Mother / Void Titan from the boss core. */
  spawnMinions(count: number, from: THREE.Vector3) {
    const type = METEOR_TYPES.pebble;
    const tier = clamp(this.plan.minTier + 1, 1, MAX_TIER);
    for (let i = 0; i < count; i++) {
      const position = from.clone().add(tmp.randomDirection().multiplyScalar(rand(1, 3)));
      const velocity = this.aimAtPlayer(position, rand(2.4, 3.4) * this.speedMul(), 0.35);
      this.field.spawn({ type, tier, position, velocity });
    }
  }

  update(dt: number) {
    if (this.paused) return;
    if (this.toSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        if (Math.random() < this.plan.swarmChance) {
          this.spawnSwarm();
          this.toSpawn -= 3;
        } else {
          this.spawnRandom();
          this.toSpawn--;
        }
        if (this.toSpawn > 0 && Math.random() < this.plan.doubleChance) {
          this.spawnRandom();
          this.toSpawn--;
        }
        this.spawnTimer = this.interval * rand(0.6, 1.3);
      }
    } else if (this.field.alive.length === 0 && this.clearTimer < 0) {
      this.clearTimer = 3;
      this.events.onWaveCleared(this.wave);
    }
    if (this.clearTimer >= 0) {
      this.clearTimer -= dt;
      if (this.clearTimer < 0) this.startWave(this.wave + 1);
    }
  }

  /** Re-centre the spawn arc on where the player is looking now. */
  setFrontHere() {
    this.frontHeading = this.currentHeading();
  }

  /** When a splitting meteor dies: 3 weaker children flying at the player. */
  spawnSplitChildren(parent: Meteor) {
    const childTier = Math.max(1, Math.floor(parent.maxHp / 2));
    const split = parent.type.split;
    if (!split) return;
    for (let i = 0; i < split.count; i++) {
      const pos = parent.position.clone().add(tmp.randomDirection().multiplyScalar(parent.radius));
      const type = METEOR_TYPES[split.childType];
      const vel = this.aimAtPlayer(pos, rand(1.5, 2.4) * this.speedMul(), 0.25);
      this.field.spawn({ type, tier: childTier, position: pos, velocity: vel });
    }
  }

  // ---- spawning --------------------------------------------------------------
  private speedMul() {
    return this.waveSpeedMul * this.meteorSpeedMul();
  }

  private spawnRandom() {
    const type = this.pickType();
    const position = this.spawnDirection().multiplyScalar(rand(GAME.spawnDistance[0], GAME.spawnDistance[1]));
    const velocity = this.aimAtPlayer(position, rand(type.speed[0], type.speed[1]) * this.speedMul());
    this.field.spawn({ type, tier: this.pickTier(type), position, velocity });
  }

  /** 3–5 pebbles of the same colour arriving together from one direction. */
  private spawnSwarm() {
    const center = this.spawnDirection().multiplyScalar(rand(68, 78));
    const type = METEOR_TYPES.pebble;
    const tier = this.pickTier(type);
    const speed = rand(2.2, 2.8) * this.speedMul();
    const [lo, hi] = this.plan.swarmSize;
    const count = lo + Math.floor(Math.random() * (hi - lo + 1));
    for (let i = 0; i < count; i++) {
      const position = center.clone().add(tmp.randomDirection().multiplyScalar(rand(1.5, 4)));
      this.field.spawn({ type, tier, position, velocity: this.aimAtPlayer(position, speed) });
    }
  }

  /** Random unit direction inside the spawn area. */
  private spawnDirection(): THREE.Vector3 {
    this.frontHeading ??= this.currentHeading();
    const { spawnArcH, spawnArcV } = this.settings();
    const heading = spawnArcH >= 360 ? rand(0, Math.PI * 2) : this.frontHeading + rand(-spawnArcH / 2, spawnArcH / 2) * DEG;
    const elevation = (spawnArcV >= 180 ? rand(-40, 85) : rand(-spawnArcV / 2, spawnArcV / 2)) * DEG;
    return directionFrom(heading, elevation);
  }

  /** Velocity toward the player (with a little random miss distance and optional scatter). */
  private aimAtPlayer(from: THREE.Vector3, speed: number, scatter = 0): THREE.Vector3 {
    const v = new THREE.Vector3(rand(-0.4, 0.4), rand(-0.3, 0.3), rand(-0.4, 0.4)).sub(from).normalize();
    if (scatter) v.add(tmp.randomDirection().multiplyScalar(scatter)).normalize();
    return v.multiplyScalar(speed);
  }

  private pickType(): MeteorType {
    const entries = (Object.entries(this.plan.types) as [MeteorTypeId, number][]).map(([id, w]) => [id, w] as const);
    return METEOR_TYPES[weightedPick<MeteorTypeId>(entries)];
  }

  /** Wave n allows colours up to n+1 hits; lower tiers are more common. */
  private pickTier(type: MeteorType): number {
    const { minTier, maxTier } = this.plan;
    return clamp(minTier + Math.floor(Math.pow(Math.random(), 1.35) * (maxTier - minTier + 1)) + type.tierBias, 1, MAX_TIER);
  }
}
