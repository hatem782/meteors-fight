import type { EscortRole } from './escorts';
import type { RunStats } from './upgrades';

/**
 * Permanent Hangar upgrades, bought with credits between runs (idle-game style:
 * many small levels, each one a bit more expensive). They are applied to the
 * starting `RunStats` of every run, before any upgrade card.
 */
export type HangarId =
  | 'hull' | 'regen' | 'cannon' | 'cooling' | 'rocketBay' | 'warhead'
  | 'novaCore' | 'salvage' | 'luck' | 'escortBay' | 'miner';

export interface HangarUpgrade {
  id: HangarId;
  icon: string;
  name: string;
  maxLevel: number;
  baseCost: number;
  /** cost multiplier per level already bought */
  growth: number;
  /** what the CURRENT level gives (level 0 = nothing yet) */
  effect(level: number): string;
  apply(stats: RunStats, level: number): void;
}

/** Escorts granted by Escort Bay levels 1, 2, 3. */
const ESCORT_BAY: readonly EscortRole[] = ['fighter', 'healer', 'laser'];

/** Credits per hour the idle miner earns at a level. */
export const minerRate = (level: number) => level * 15;
/** The miner stops filling after this long away. */
export const MINER_MAX_HOURS = 8;

export const HANGAR: readonly HangarUpgrade[] = [
  {
    id: 'hull', icon: '🛡️', name: 'Reinforced Hull', maxLevel: 15, baseCost: 100, growth: 1.35,
    effect: l => `+${l * 12} max shield`,
    apply: (s, l) => { s.maxShield += l * 12; },
  },
  {
    id: 'regen', icon: '🔋', name: 'Shield Capacitor', maxLevel: 10, baseCost: 150, growth: 1.4,
    effect: l => `+${(l * 0.6).toFixed(1)} shield/s recharge`,
    apply: (s, l) => { s.shieldRegen += l * 0.6; },
  },
  {
    id: 'cannon', icon: '💥', name: 'Cannon Calibration', maxLevel: 20, baseCost: 120, growth: 1.33,
    effect: l => `+${l * 8}% weapon damage`,
    apply: (s, l) => { s.damageMul *= 1 + l * 0.08; },
  },
  {
    id: 'cooling', icon: '❄️', name: 'Cooling System', maxLevel: 15, baseCost: 140, growth: 1.35,
    effect: l => `+${l * 5}% fire rate`,
    apply: (s, l) => { s.fireRateMul *= 1 + l * 0.05; },
  },
  {
    id: 'rocketBay', icon: '🚀', name: 'Rocket Bay', maxLevel: 6, baseCost: 250, growth: 1.6,
    effect: l => `+${l} rocket ammo, ${l * 6}% faster reload`,
    apply: (s, l) => { s.rocketAmmoMax += l; s.rocketRechargeTime *= 1 - l * 0.06; },
  },
  {
    id: 'warhead', icon: '🧨', name: 'Warheads', maxLevel: 12, baseCost: 200, growth: 1.4,
    effect: l => `+${l * 12}% rocket damage & blast`,
    apply: (s, l) => { s.rocketDamageMul *= 1 + l * 0.12; },
  },
  {
    id: 'novaCore', icon: '🌀', name: 'Nova Core', maxLevel: 3, baseCost: 500, growth: 2.2,
    effect: l => `start with +${l} NOVA`,
    apply: (s, l) => { s.startNovas += l; },
  },
  {
    id: 'salvage', icon: '💰', name: 'Salvage Crew', maxLevel: 15, baseCost: 300, growth: 1.45,
    effect: l => `+${l * 10}% credits per run`,
    apply: (s, l) => { s.creditMul *= 1 + l * 0.1; },
  },
  {
    id: 'luck', icon: '🍀', name: 'Lucky Charm', maxLevel: 8, baseCost: 400, growth: 1.5,
    effect: l => `rare & epic cards ${l ? '+' + l * 15 + '% more often' : 'normal'}`,
    apply: (s, l) => { s.cardLuck += l * 0.15; },
  },
  {
    id: 'escortBay', icon: '🛸', name: 'Escort Bay', maxLevel: 3, baseCost: 1500, growth: 2.5,
    effect: l => (l ? `start with: ${ESCORT_BAY.slice(0, l).join(' + ')}` : 'start runs alone'),
    apply: (s, l) => { for (const role of ESCORT_BAY.slice(0, l)) s.escorts[role] += 1; },
  },
  {
    id: 'miner', icon: '⛏️', name: 'Asteroid Miner', maxLevel: 20, baseCost: 200, growth: 1.45,
    effect: l => `idle income: ${minerRate(l)} credits/hour (up to ${MINER_MAX_HOURS} h)`,
    apply: () => {},
  },
];

export const getHangarUpgrade = (id: HangarId): HangarUpgrade => HANGAR.find(h => h.id === id)!;

/** Price of the NEXT level. */
export const hangarCost = (u: HangarUpgrade, level: number) => Math.round(u.baseCost * Math.pow(u.growth, level));
