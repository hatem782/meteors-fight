import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type TrackingPreference = 'auto' | 'gyro' | 'vision' | 'touch';
export type SpawnArcHorizontal = 90 | 120 | 180 | 360;
export type SpawnArcVertical = 60 | 90 | 120 | 180;

export interface Settings {
  /** camera field of view across the LONG side of the video, in degrees */
  fov: number;
  tracking: TrackingPreference;
  aimAssist: boolean;
  showLabels: boolean;
  sound: boolean;
  /** horizontal spread (degrees) of the area meteors spawn in, centred on "front" */
  spawnArcH: SpawnArcHorizontal;
  /** vertical spread (degrees) centred on eye level; 180 = includes overhead */
  spawnArcV: SpawnArcVertical;
}

export const DEFAULT_SETTINGS: Settings = {
  fov: 64,
  tracking: 'auto',
  aimAssist: true,
  showLabels: true,
  sound: true,
  spawnArcH: 90,
  spawnArcV: 60,
};

interface SettingsStore extends Settings {
  update(patch: Partial<Settings>): void;
}

/**
 * User settings, persisted to localStorage.
 * React: `useSettings(s => s.fov)`. Game code (outside React): `getSettings().fov`.
 */
export const useSettings = create<SettingsStore>()(
  persist(set => ({ ...DEFAULT_SETTINGS, update: patch => set(patch) }), { name: 'meteors-fight-settings', version: 1 }),
);

export const getSettings = (): Settings => useSettings.getState();
