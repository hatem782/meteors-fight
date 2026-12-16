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
export const tierForHp = (hp: number): ColorTier => TIERS[clamp(Math.ceil(hp - 1e-6), 1, MAX_TIER) - 1];

/** Swatch colour for UI chips (black needs a dark swatch, not its light HUD colour). */
export const swatchColor = (tier: ColorTier) => (tier.level === MAX_TIER ? '#18181e' : tier.css);

/** Meteor shapes/behaviours. Colour (hit points) is chosen separately, see WaveDirector. */
export type MeteorTypeId = 'pebble' | 'rock' | 'comet' | 'boulder' | 'iron' | 'crystal';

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
  /** fraction of normal damage it ignores (critical hits ignore armour) */
  armor: number;
  /** breaks into smaller meteors when destroyed */
  split: { count: number; childType: MeteorTypeId } | null;
  /**
   * 3D models (names in public/models/rocks.glb, converted from the Unity project).
   * One is picked at random. Falls back to a procedural rock if models can't load.
   */
  models: readonly string[];
  /** relative spawn weight */
  weight: number;
}

export const METEOR_TYPES: Record<MeteorTypeId, MeteorType> = {
  pebble:  { id: 'pebble',  name: 'PEBBLE',  description: 'small · fast',              radius: 0.4,  speed: [2.4, 3],   impactDamage: 4,  scoreMultiplier: 1.2, tierBias: -1, weaves: false, armor: 0,   split: null,                                   models: ['rock_1', 'rock_2', 'rock_3', 'rock_5', 'rock_6', 'rock_7'], weight: 3 },
  rock:    { id: 'rock',    name: 'ROCK',    description: 'medium',                    radius: 0.8,  speed: [1.6, 2.1], impactDamage: 8,  scoreMultiplier: 1,   tierBias: 0,  weaves: false, armor: 0,   split: null,                                   models: ['glowing_rock_1', 'glowing_rock_3', 'glowing_rock_4', 'rock_8', 'rock_9'], weight: 4 },
  comet:   { id: 'comet',   name: 'COMET',   description: 'weaves side to side',       radius: 0.65, speed: [2.1, 2.6], impactDamage: 7,  scoreMultiplier: 1.4, tierBias: 0,  weaves: true,  armor: 0,   split: null,                                   models: ['ice_rock'], weight: 2 },
  boulder: { id: 'boulder', name: 'BOULDER', description: 'huge · splits into 3',      radius: 1.5,  speed: [1.1, 1.4], impactDamage: 14, scoreMultiplier: 1.5, tierBias: 1,  weaves: false, armor: 0,   split: { count: 3, childType: 'rock' },      models: ['glowing_rock_6', 'rock_4', 'glowing_rock_2'], weight: 1.5 },
  iron:    { id: 'iron',    name: 'IRON CORE', description: 'armoured · takes half damage', radius: 1.1, speed: [1.2, 1.6], impactDamage: 16, scoreMultiplier: 1.8, tierBias: 2, weaves: false, armor: 0.5, split: null,                                 models: ['scifi_rock_1', 'scifi_rock_2', 'scifi_rock_3', 'scifi_rock_4'], weight: 1.2 },
  crystal: { id: 'crystal', name: 'CRYSTAL', description: 'shatters into 4 fast shards', radius: 1,  speed: [1.5, 1.9], impactDamage: 10, scoreMultiplier: 1.6, tierBias: 1,  weaves: false, armor: 0,   split: { count: 4, childType: 'pebble' },    models: ['gem_1', 'gem_2', 'gem_3'], weight: 1.2 },
};
