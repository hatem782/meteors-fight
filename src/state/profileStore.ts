import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getHangarUpgrade, hangarCost, minerRate, MINER_MAX_HOURS, type HangarId } from '../config/hangar';
import { LEVELS } from '../config/levels';
import { WEAPONS, type WeaponId } from '../config/weapons';

/**
 * The player's permanent progress (saved in localStorage): credits, unlocked
 * levels, Hangar upgrades, owned weapons. The game writes to it when a run ends;
 * the menus (Hangar, level select) read and change it.
 */
export interface Profile {
  credits: number;
  /** highest campaign level that can be played */
  unlockedLevel: number;
  /** best star rating per level id */
  levelStars: Record<number, number>;
  bestScores: { endless: number; levels: Record<number, number> };
  hangar: Partial<Record<HangarId, number>>;
  ownedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  /** when the idle miner was last emptied (ms since epoch) */
  minerCollectedAt: number;
  lifetime: { runs: number; kills: number; bosses: number; creditsEarned: number };
}

/** What a finished run reports. */
export interface RunRecord {
  mode: 'level' | 'endless';
  levelId: number;
  victory: boolean;
  score: number;
  stars: number;
  credits: number;
  kills: number;
  bosses: number;
}

const INITIAL_PROFILE: Profile = {
  credits: 0,
  unlockedLevel: 1,
  levelStars: {},
  bestScores: { endless: 0, levels: {} },
  hangar: {},
  ownedWeapons: ['blaster'],
  equippedWeapon: 'blaster',
  minerCollectedAt: Date.now(),
  lifetime: { runs: 0, kills: 0, bosses: 0, creditsEarned: 0 },
};

interface ProfileStore extends Profile {
  /** buys the next level of a Hangar upgrade; false if it can't be afforded */
  buyHangar(id: HangarId): boolean;
  buyWeapon(id: WeaponId): boolean;
  equipWeapon(id: WeaponId): void;
  /** banks a finished run: credits, stars, unlocks, records */
  recordRun(run: RunRecord): void;
  /** credits the idle miner has collected so far */
  pendingMinerCredits(now?: number): number;
  collectMiner(): number;
  resetProgress(): void;
}

export const useProfile = create<ProfileStore>()(
  persist(
    (set, get) => ({
      ...INITIAL_PROFILE,

      buyHangar(id) {
        const s = get();
        const upgrade = getHangarUpgrade(id);
        const level = s.hangar[id] ?? 0;
        const cost = hangarCost(upgrade, level);
        if (level >= upgrade.maxLevel || s.credits < cost) return false;
        // collect what the miner earned at the old rate before changing it
        const mined = id === 'miner' ? s.pendingMinerCredits() : 0;
        set({
          credits: s.credits - cost + mined,
          hangar: { ...s.hangar, [id]: level + 1 },
          ...(id === 'miner' ? { minerCollectedAt: Date.now() } : {}),
        });
        return true;
      },

      buyWeapon(id) {
        const s = get();
        const price = WEAPONS[id].price;
        if (s.ownedWeapons.includes(id) || s.credits < price) return false;
        set({ credits: s.credits - price, ownedWeapons: [...s.ownedWeapons, id], equippedWeapon: id });
        return true;
      },

      equipWeapon(id) {
        if (get().ownedWeapons.includes(id)) set({ equippedWeapon: id });
      },

      recordRun(run) {
        const s = get();
        const levels = { ...s.bestScores.levels };
        const levelStars = { ...s.levelStars };
        let unlockedLevel = s.unlockedLevel;
        if (run.mode === 'level') {
          levels[run.levelId] = Math.max(levels[run.levelId] ?? 0, run.score);
          if (run.victory) {
            levelStars[run.levelId] = Math.max(levelStars[run.levelId] ?? 0, run.stars);
            unlockedLevel = Math.min(LEVELS.length, Math.max(unlockedLevel, run.levelId + 1));
          }
        }
        set({
          credits: s.credits + run.credits,
          unlockedLevel,
          levelStars,
          bestScores: { endless: run.mode === 'endless' ? Math.max(s.bestScores.endless, run.score) : s.bestScores.endless, levels },
          lifetime: {
            runs: s.lifetime.runs + 1,
            kills: s.lifetime.kills + run.kills,
            bosses: s.lifetime.bosses + run.bosses,
            creditsEarned: s.lifetime.creditsEarned + run.credits,
          },
        });
      },

      pendingMinerCredits(now = Date.now()) {
        const s = get();
        const hours = Math.min(MINER_MAX_HOURS, Math.max(0, now - s.minerCollectedAt) / 3_600_000);
        return Math.floor(hours * minerRate(s.hangar.miner ?? 0));
      },

      collectMiner() {
        const amount = get().pendingMinerCredits();
        set(s => ({ credits: s.credits + amount, minerCollectedAt: Date.now() }));
        return amount;
      },

      resetProgress() {
        set({ ...INITIAL_PROFILE, minerCollectedAt: Date.now() });
      },
    }),
    { name: 'meteors-fight-profile', version: 1 },
  ),
);

export const getProfile = (): Profile => useProfile.getState();
