import { create } from 'zustand';
import type { UpgradeId } from '../config/upgrades';

/**
 * UI-facing state of the current run.
 *
 * The game engine (src/game) runs at 60 fps outside React and only WRITES here,
 * a few times per second (see Game.publishHud). React components only READ from here
 * and call methods on the Game instance (via `useGame()`) to act.
 */

/** menu → starting (camera/permissions) → playing ⇄ cards → over → menu */
export type Phase = 'menu' | 'starting' | 'playing' | 'cards' | 'over';
export type TrackingMode = 'gyro' | 'vision' | 'touch';

export type RunRequest = { mode: 'level'; levelId: number } | { mode: 'endless' };

export interface TargetInfo {
  title: string;
  description: string;
  color: string;
  hp: number;
  maxHp: number;
  distance: number;
  /** seconds to impact; Infinity for targets that don't fly at you */
  eta: number;
  shielded: boolean;
}

export interface LegendRow {
  tier: number;
  name: string;
  swatch: string;
  count: number;
}

export interface NearestThreat {
  name: string;
  distance: number;
  eta: number;
  danger: boolean;
}

export interface BossHud {
  name: string;
  phase: string;
  hp: number;
  maxHp: number;
  color: string;
}

export interface HudSnapshot {
  score: number;
  combo: number;
  /** e.g. "LEVEL 3 · WAVE 2/3", "ENDLESS · WAVE 7" */
  stageLabel: string;
  shield: number;
  maxShield: number;
  novas: number;
  novaReady: boolean;
  rockets: { ammo: number; max: number; reload: number };
  /** 0..1 progress toward the next upgrade card */
  upgradeProgress: number;
  credits: number;
  legend: LegendRow[];
  nearest: NearestThreat | null;
  target: TargetInfo | null;
  boss: BossHud | null;
  tracking: { mode: TrackingMode; lowTexture: boolean };
  perks: { id: UpgradeId; level: number }[];
  fps: number;
}

export interface BannerMessage {
  /** changes every time, so the banner animation restarts */
  id: number;
  title: string;
  subtitle: string;
  tone: 'info' | 'danger' | 'success';
}

export interface RunResult {
  request: RunRequest;
  victory: boolean;
  score: number;
  wave: number;
  kills: number;
  upgrades: number;
  credits: number;
  stars: number;
  best: number;
  /** a new campaign level was unlocked by this run */
  unlocked: number | null;
}

interface GameStore {
  phase: Phase;
  settingsOpen: boolean;
  hud: HudSnapshot;
  banner: BannerMessage | null;
  /** increments on every hit taken; DamageFlash replays its animation when it changes */
  damageFlashId: number;
  cardChoices: UpgradeId[];
  result: RunResult | null;
  /** true while the 3D models are loading */
  loadingModels: boolean;
}

export const INITIAL_HUD: HudSnapshot = {
  score: 0, combo: 1, stageLabel: '', shield: 100, maxShield: 100, novas: 0, novaReady: false,
  rockets: { ammo: 0, max: 0, reload: 0 }, upgradeProgress: 0, credits: 0,
  legend: [], nearest: null, target: null, boss: null,
  tracking: { mode: 'touch', lowTexture: false }, perks: [], fps: 0,
};

export const useGameStore = create<GameStore>()(() => ({
  phase: 'menu',
  settingsOpen: false,
  hud: INITIAL_HUD,
  banner: null,
  damageFlashId: 0,
  cardChoices: [],
  result: null,
  loadingModels: true,
}));
