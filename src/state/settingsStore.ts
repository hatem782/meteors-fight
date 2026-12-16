import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type TrackingPreference = 'auto' | 'gyro' | 'vision' | 'touch';
export type SpawnArcHorizontal = 90 | 120 | 180 | 360;
export type SpawnArcVertical = 60 | 90 | 120 | 180;
export type Quality = 'low' | 'medium' | 'high';
export type Difficulty = 'easy' | 'normal' | 'hard';

export interface Settings {
  // ---- gameplay
  difficulty: Difficulty;
  /** horizontal spread (degrees) of the area meteors spawn in, centred on "front" */
  spawnArcH: SpawnArcHorizontal;
  /** vertical spread (degrees) centred on eye level; 180 = includes overhead */
  spawnArcV: SpawnArcVertical;
  aimAssist: boolean;
  showLabels: boolean;
  // ---- controls
  /** tapping the left/right half of the screen fires that gun */
  tapToFire: boolean;
  vibration: boolean;
  // ---- graphics
  quality: Quality;
  /** use the 3D models from the Unity project (off = simple procedural shapes) */
  models: boolean;
  showFps: boolean;
  // ---- audio
  sound: boolean;
  /** 0..1 */
  volume: number;
  // ---- AR / tracking
  /** camera field of view across the LONG side of the video, in degrees */
  fov: number;
  tracking: TrackingPreference;
}

export const DEFAULT_SETTINGS: Settings = {
  difficulty: 'normal',
  spawnArcH: 90,
  spawnArcV: 60,
  aimAssist: true,
  showLabels: true,
  tapToFire: true,
  vibration: true,
  quality: 'medium',
  models: true,
  showFps: false,
  sound: true,
  volume: 0.8,
  fov: 64,
  tracking: 'auto',
};

/** Meteor speed and impact damage multipliers per difficulty. */
export const DIFFICULTY: Record<Difficulty, { speed: number; damage: number; credits: number }> = {
  easy: { speed: 0.85, damage: 0.7, credits: 0.8 },
  normal: { speed: 1, damage: 1, credits: 1 },
  hard: { speed: 1.2, damage: 1.35, credits: 1.4 },
};

interface SettingsStore extends Settings {
  update(patch: Partial<Settings>): void;
  resetSettings(): void;
}

/**
 * User settings, persisted to localStorage. New fields get their default
 * automatically (persist merges saved values over DEFAULT_SETTINGS).
 * React: `useSettings(s => s.fov)`. Game code (outside React): `getSettings().fov`.
 */
export const useSettings = create<SettingsStore>()(
  persist(
    set => ({ ...DEFAULT_SETTINGS, update: patch => set(patch), resetSettings: () => set(DEFAULT_SETTINGS) }),
    { name: 'meteors-fight-settings', version: 1 },
  ),
);

export const getSettings = (): Settings => useSettings.getState();
