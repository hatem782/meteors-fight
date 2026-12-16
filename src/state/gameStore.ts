import { create } from 'zustand';
import type { UpgradeId } from '../config/upgrades';

/**
 * UI-facing game state.
 *
 * The game engine (src/game) runs at 60 fps outside React and only WRITES here,
 * a few times per second (see Game.publishHud). React components only READ from here
 * and call methods on the Game instance (via `useGame()`) to act.
 */

export type Phase = 'menu' | 'starting' | 'playing' | 'cards' | 'over';
export type TrackingMode = 'gyro' | 'vision' | 'touch';

export interface TargetInfo {
  title: string;
  description: string;
  color: string;
  hp: number;
  maxHp: number;
  distance: number;
  eta: number;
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

export interface HudSnapshot {
  score: number;
  combo: number;
  wave: number;
  shield: number;
  maxShield: number;
  novas: number;
  novaReady: boolean;
  /** 0..1 progress toward the next upgrade card */
  upgradeProgress: number;
  legend: LegendRow[];
  nearest: NearestThreat | null;
  target: TargetInfo | null;
  tracking: { mode: TrackingMode; lowTexture: boolean };
  perks: { id: UpgradeId; level: number }[];
}

export interface BannerMessage {
  /** changes every time, so the banner animation restarts */
  id: number;
  title: string;
  subtitle: string;
}

export interface RunResult {
  score: number;
  wave: number;
  kills: number;
  upgrades: number;
  best: number;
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
}

export const INITIAL_HUD: HudSnapshot = {
  score: 0, combo: 1, wave: 0, shield: 100, maxShield: 100, novas: 0, novaReady: false,
  upgradeProgress: 0, legend: [], nearest: null, target: null,
  tracking: { mode: 'touch', lowTexture: false }, perks: [],
};

export const useGameStore = create<GameStore>()(() => ({
  phase: 'menu',
  settingsOpen: false,
  hud: INITIAL_HUD,
  banner: null,
  damageFlashId: 0,
  cardChoices: [],
  result: null,
}));
