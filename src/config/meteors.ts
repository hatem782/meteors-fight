import * as THREE from 'three';
import { clamp } from '../utils/math';

/**
 * Colour tiers. A meteor's colour ALWAYS equals its remaining hits:
 * light colours are weak, dark colours are tough. When you damage a meteor it
 * changes to the lighter colour that matches its new hit count.
 */
export interface ColorTier {
  /** 1..9 — also the number of hits a fresh meteor of this colour takes */
  level: number;
  name: string;
  /** colour used in the 2D HUD (labels, radar, legend) */
  css: string;
  body: number;
  emissive: number;
  emissiveIntensity: number;
  glow: number;
  glowOpacity: number;
  glowColor: THREE.Color;
}

const TIER_DATA: Omit<ColorTier, 'level' | 'glowColor'>[] = [
  { name: 'WHITE',  css: '#ffffff', body: 0xf2f4ff, emissive: 0xffffff, emissiveIntensity: 0.22, glow: 0xffffff, glowOpacity: 0.45 },
  { name: 'YELLOW', css: '#ffe03a', body: 0xffd84a, emissive: 0xffc400, emissiveIntensity: 0.35, glow: 0xffd84a, glowOpacity: 0.55 },
  { name: 'GREEN',  css: '#3cff6a', body: 0x46e86e, emissive: 0x22ff55, emissiveIntensity: 0.35, glow: 0x3cff6a, glowOpacity: 0.55 },
  { name: 'ORANGE', css: '#ff9a2a', body: 0xff8a2a, emissive: 0xff6a00, emissiveIntensity: 0.38, glow: 0xff8a2a, glowOpacity: 0.55 },
  { name: 'RED',    css: '#ff3a3a', body: 0xe82a2a, emissive: 0xff1010, emissiveIntensity: 0.40, glow: 0xff3030, glowOpacity: 0.55 },
  { name: 'VIOLET', css: '#c070ff', body: 0xb44cff, emissive: 0xa020ff, emissiveIntensity: 0.42, glow: 0xc070ff, glowOpacity: 0.55 },
  { name: 'BLUE',   css: '#3d8bff', body: 0x2860e0, emissive: 0x1a4dff, emissiveIntensity: 0.45, glow: 0x3d7bff, glowOpacity: 0.55 },
  { name: 'INDIGO', css: '#7a66ff', body: 0x3a22a8, emissive: 0x3a10ff, emissiveIntensity: 0.45, glow: 0x6a4cff, glowOpacity: 0.5 },
  // black meteors get a purple glow, otherwise they would be invisible in a dark room
  { name: 'BLACK',  css: '#a89cc8', body: 0x18181e, emissive: 0x2a0a40, emissiveIntensity: 0.6,  glow: 0x8040ff, glowOpacity: 0.35 },
];

export const TIERS: readonly ColorTier[] = TIER_DATA.map((t, i) => ({ ...t, level: i + 1, glowColor: new THREE.Color(t.glow) }));
export const MAX_TIER = TIERS.length;

/** Tier for a given amount of remaining hit points (rounded up, clamped to 1..9). */
export const tierForHp = (hp: number): ColorTier => TIERS[clamp(Math.ceil(hp), 1, MAX_TIER) - 1];

/** Swatch colour for UI chips (black needs a dark swatch, not its light HUD colour). */
export const swatchColor = (tier: ColorTier) => (tier.level === MAX_TIER ? '#18181e' : tier.css);

/** Meteor shapes/behaviours. Colour (hit points) is chosen separately, see WaveDirector. */
export type MeteorTypeId = 'pebble' | 'rock' | 'comet' | 'boulder';

export interface MeteorType {
  id: MeteorTypeId;
  name: string;
  description: string;
  radius: number;
  speed: readonly [min: number, max: number];
  /** shield damage on impact (+2 per colour tier) */
  impactDamage: number;
  scoreMultiplier: number;
  /** shifts the random colour tier (pebbles tend to be weaker, boulders tougher) */
  tierBias: number;
  weaves: boolean;
  /** splits into 3 weaker meteors when destroyed */
  splits: boolean;
  /** first wave in which this type can appear */
  firstWave: number;
  /** relative spawn weight */
  weight: number;
}

export const METEOR_TYPES: Record<MeteorTypeId, MeteorType> = {
  pebble:  { id: 'pebble',  name: 'PEBBLE',  description: 'small · fast',         radius: 0.4,  speed: [2.4, 3],   impactDamage: 4,  scoreMultiplier: 1.2, tierBias: -1, weaves: false, splits: false, firstWave: 1, weight: 3 },
  rock:    { id: 'rock',    name: 'ROCK',    description: 'medium',               radius: 0.8,  speed: [1.6, 2.1], impactDamage: 8,  scoreMultiplier: 1,   tierBias: 0,  weaves: false, splits: false, firstWave: 1, weight: 4 },
  comet:   { id: 'comet',   name: 'COMET',   description: 'weaves side to side',  radius: 0.65, speed: [2.1, 2.6], impactDamage: 7,  scoreMultiplier: 1.4, tierBias: 0,  weaves: true,  splits: false, firstWave: 2, weight: 2 },
  boulder: { id: 'boulder', name: 'BOULDER', description: 'huge · splits into 3', radius: 1.5,  speed: [1.1, 1.4], impactDamage: 14, scoreMultiplier: 1.5, tierBias: 1,  weaves: false, splits: true,  firstWave: 3, weight: 1.5 },
};
