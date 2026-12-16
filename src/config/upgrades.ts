/**
 * Upgrade cards offered at score milestones.
 *
 * `UpgradeStats` holds every number the weapons read each frame. A card's `apply`
 * changes those numbers and may call `UpgradeEffects` for things that touch the world
 * (spawn a wingman, repair the shield...). To add a card: add an id, a stat if needed,
 * and an entry in UPGRADE_CARDS. The UI picks it up automatically.
 */

export type UpgradeId =
  | 'damage' | 'fireRate' | 'multishot' | 'boltSpeed' | 'piercing'
  | 'missiles' | 'wingman' | 'shield' | 'nova' | 'slow';

export interface UpgradeStats {
  boltDamage: number;
  fireRateMul: number;
  extraBolts: number;
  boltSpeedMul: number;
  pierce: number;
  missileLevel: number;
  wingmen: number;
  meteorSpeedMul: number;
  maxShield: number;
  shieldRegen: number; // shield points per second
  levels: Partial<Record<UpgradeId, number>>;
}

export const createUpgradeStats = (): UpgradeStats => ({
  boltDamage: 1,
  fireRateMul: 1,
  extraBolts: 0,
  boltSpeedMul: 1,
  pierce: 0,
  missileLevel: 0,
  wingmen: 0,
  meteorSpeedMul: 1,
  maxShield: 100,
  shieldRegen: 4,
  levels: {},
});

/** World side-effects a card may trigger. Implemented by the Game. */
export interface UpgradeEffects {
  addWingman(): void;
  repairShield(): void;
  addNovas(count: number): void;
  slowExistingMeteors(factor: number): void;
}

export interface UpgradeCard {
  id: UpgradeId;
  icon: string;
  name: string;
  maxLevel: number;
  describe(stats: UpgradeStats): string;
  apply(stats: UpgradeStats, fx: UpgradeEffects): void;
}

export const UPGRADE_CARDS: readonly UpgradeCard[] = [
  {
    id: 'damage', icon: '💥', name: 'Heavy Rounds', maxLevel: 6,
    describe: s => `+1 damage per bolt (${s.boltDamage} → ${s.boltDamage + 1})`,
    apply: s => { s.boltDamage += 1; },
  },
  {
    id: 'fireRate', icon: '⚡', name: 'Rapid Fire', maxLevel: 5,
    describe: () => '+30% fire rate on both guns',
    apply: s => { s.fireRateMul *= 1.3; },
  },
  {
    id: 'multishot', icon: '🔱', name: 'Multishot', maxLevel: 4,
    describe: s => `+1 bolt per shot, fanned out (${1 + s.extraBolts} → ${2 + s.extraBolts})`,
    apply: s => { s.extraBolts += 1; },
  },
  {
    id: 'boltSpeed', icon: '🚀', name: 'Velocity', maxLevel: 3,
    describe: () => '+35% bolt speed: hits far meteors sooner',
    apply: s => { s.boltSpeedMul *= 1.35; },
  },
  {
    id: 'piercing', icon: '🗡️', name: 'Piercing', maxLevel: 3,
    describe: () => 'Bolts punch through +1 extra meteor',
    apply: s => { s.pierce += 1; },
  },
  {
    id: 'missiles', icon: '🎯', name: 'Auto Missiles', maxLevel: 5,
    describe: s => (s.missileLevel ? 'More missiles, fired faster, bigger blast' : 'A launcher fires homing missiles at the closest threats on its own'),
    apply: s => { s.missileLevel += 1; },
  },
  {
    id: 'wingman', icon: '🛸', name: 'Wingman Ship', maxLevel: 3,
    describe: s => `A fighter ship flies around you and shoots meteors (${s.wingmen} → ${s.wingmen + 1})`,
    apply: (s, fx) => { s.wingmen += 1; fx.addWingman(); },
  },
  {
    id: 'shield', icon: '🛡️', name: 'Shield Boost', maxLevel: 4,
    describe: () => '+25 max shield, full repair, faster recharge',
    apply: (s, fx) => { s.maxShield += 25; s.shieldRegen += 2; fx.repairShield(); },
  },
  {
    id: 'nova', icon: '🌀', name: 'Nova Charges', maxLevel: 99,
    describe: () => '+2 NOVA blasts',
    apply: (_s, fx) => { fx.addNovas(2); },
  },
  {
    id: 'slow', icon: '❄️', name: 'Gravity Brake', maxLevel: 3,
    describe: () => 'All meteors 15% slower',
    apply: (s, fx) => { s.meteorSpeedMul *= 0.85; fx.slowExistingMeteors(0.85); },
  },
];

export const getUpgradeCard = (id: UpgradeId): UpgradeCard => {
  const card = UPGRADE_CARDS.find(c => c.id === id);
  if (!card) throw new Error(`Unknown upgrade card: ${id}`);
  return card;
};

/** Random distinct cards the player hasn't maxed out yet. */
export function drawUpgradeCards(stats: UpgradeStats, count = 3): UpgradeId[] {
  const pool = UPGRADE_CARDS.filter(c => (stats.levels[c.id] ?? 0) < c.maxLevel).map(c => c.id);
  const picked: UpgradeId[] = [];
  while (picked.length < count && pool.length) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return picked;
}
