import type { BossId } from './bosses';
import type { MeteorTypeId } from './meteors';
import { clamp } from '../utils/math';

/**
 * Campaign levels. Each level = a few meteor waves, then a boss.
 * Clearing a level unlocks the next one and pays its reward.
 *
 * Difficulty is ONE number, `pressure`, that grows slowly: +1 per level and a
 * fraction per wave inside a level. Every wave parameter is derived from it in
 * `wavePlan()`, so the whole curve can be tuned in one place.
 */
export interface LevelDef {
  id: number;
  name: string;
  waves: number;
  boss: BossId;
  /** boss hit points multiplier */
  bossHp: number;
  /** credits for clearing the level */
  reward: number;
}

export const LEVELS: readonly LevelDef[] = [
  { id: 1,  name: 'Low Orbit',      waves: 2, boss: 'sentinel', bossHp: 0.6, reward: 120 },
  { id: 2,  name: 'Debris Field',   waves: 3, boss: 'sentinel', bossHp: 0.8, reward: 180 },
  { id: 3,  name: 'Ice Belt',       waves: 3, boss: 'sentinel', bossHp: 1,   reward: 250 },
  { id: 4,  name: 'Red Dust',       waves: 3, boss: 'warden',   bossHp: 0.7, reward: 330 },
  { id: 5,  name: 'Shattered Moon', waves: 4, boss: 'warden',   bossHp: 0.9, reward: 420 },
  { id: 6,  name: 'Obelisk Gate',   waves: 4, boss: 'warden',   bossHp: 1.1, reward: 520 },
  { id: 7,  name: 'The Swarm',      waves: 4, boss: 'hive',     bossHp: 0.8, reward: 640 },
  { id: 8,  name: 'Iron Rain',      waves: 4, boss: 'hive',     bossHp: 1,   reward: 780 },
  { id: 9,  name: 'Crystal Storm',  waves: 5, boss: 'hive',     bossHp: 1.2, reward: 940 },
  { id: 10, name: 'Dark Nebula',    waves: 5, boss: 'titan',    bossHp: 0.8, reward: 1120 },
  { id: 11, name: 'Event Horizon',  waves: 5, boss: 'titan',    bossHp: 1,   reward: 1320 },
  { id: 12, name: 'Void Throne',    waves: 6, boss: 'titan',    bossHp: 1.3, reward: 1600 },
];

export const getLevel = (id: number): LevelDef | undefined => LEVELS.find(l => l.id === id);

/** Everything the WaveDirector needs to run one wave. */
export interface WavePlan {
  count: number;
  /** seconds between spawns (randomised ±) */
  interval: number;
  minTier: number;
  maxTier: number;
  speedMul: number;
  /** chance a spawn is a swarm of small meteors instead of one */
  swarmChance: number;
  swarmSize: readonly [min: number, max: number];
  /** chance a second meteor spawns at the same time */
  doubleChance: number;
  /** spawn weights; types missing here don't appear */
  types: Partial<Record<MeteorTypeId, number>>;
  /** one-line hint shown under the "WAVE n" banner */
  intro: string;
}

/** When each meteor type joins the mix (in pressure units). */
const TYPE_UNLOCKS: readonly [MeteorTypeId, number, number, string][] = [
  // type, pressure, weight, intro
  ['pebble', 0, 3, ''],
  ['rock', 0, 4, ''],
  ['comet', 1, 2, 'New: COMETS weave side to side'],
  ['boulder', 2, 1.5, 'New: BOULDERS split into 3'],
  ['iron', 4, 1.2, 'New: IRON CORES are armoured (half damage)'],
  ['crystal', 6, 1.2, 'New: CRYSTALS shatter into fast shards'],
];

/**
 * Builds the plan for a wave from the difficulty pressure.
 * Level 1 wave 1 = pressure 0 (a handful of white/yellow rocks);
 * level 12 last wave ≈ pressure 11.8 (big, fast, dark, mixed waves).
 */
export function wavePlan(pressure: number, waveInLevel: number): WavePlan {
  const p = Math.max(0, pressure);
  const types: WavePlan['types'] = {};
  let intro = '';
  for (const [type, at, weight, text] of TYPE_UNLOCKS) {
    if (p >= at) types[type] = weight;
    if (text && p >= at && p < at + 1 && !intro) intro = text;
  }
  const maxTier = clamp(2 + Math.floor(p * 0.62), 2, 9);
  return {
    count: Math.round(5 + p * 1.6 + waveInLevel * 1.5),
    interval: Math.max(0.7, 2.9 - p * 0.17),
    minTier: clamp(1 + Math.floor(p * 0.25), 1, 4),
    maxTier,
    speedMul: 1 + p * 0.045,
    swarmChance: p < 1.5 ? 0 : Math.min(0.38, 0.08 + p * 0.03),
    swarmSize: [3, 3 + Math.floor(p / 3)],
    doubleChance: p < 3 ? 0 : Math.min(0.45, (p - 3) * 0.06),
    types,
    intro: intro || `Toughest colour: ${maxTier} hits`,
  };
}

/** Pressure for wave `wave` (1-based) of a campaign level. */
export const levelPressure = (level: LevelDef, wave: number) => level.id - 1 + (wave - 1) / level.waves;

/** Endless mode: pressure keeps climbing; a boss every `ENDLESS_BOSS_EVERY` waves. */
export const ENDLESS_BOSS_EVERY = 5;
export const endlessPressure = (wave: number) => (wave - 1) * 0.7;
export const ENDLESS_BOSSES: readonly BossId[] = ['sentinel', 'warden', 'hive', 'titan'];

/** Stars for a cleared level, from the shield you had left. */
export const starsFor = (shieldFraction: number) => (shieldFraction > 0.7 ? 3 : shieldFraction > 0.35 ? 2 : 1);
