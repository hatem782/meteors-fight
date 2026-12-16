import { GAME } from './constants';
import { ESCORTS, MAX_ESCORTS_PER_ROLE, type EscortRole } from './escorts';

/**
 * In-run upgrade cards (swarm-game style) and the numbers they change.
 *
 * `RunStats` holds every number the weapons, escorts and shield read each frame.
 * A run starts from `createRunStats()` + Hangar upgrades; each card's `apply`
 * changes those numbers and may call `UpgradeEffects` for things that touch the
 * world (spawn an escort, repair the shield...).
 *
 * To add a card: add an id to `UpgradeId`, a stat if needed, and an entry in
 * UPGRADE_CARDS. The card picker UI shows it automatically.
 */
export type UpgradeId =
  // common
  | 'damage' | 'fireRate' | 'velocity' | 'shield' | 'repair' | 'nova' | 'slow' | 'regen' | 'rocketRack'
  // rare
  | 'multishot' | 'piercing' | 'crit' | 'explosive' | 'cryo' | 'autoRockets' | 'fighter' | 'healer'
  // epic
  | 'chain' | 'laserShip' | 'rocketShip' | 'overdrive';

export type Rarity = 'common' | 'rare' | 'epic';

export interface RunStats {
  // primary weapon
  damageMul: number;
  fireRateMul: number;
  extraProjectiles: number;
  projectileSpeedMul: number;
  pierce: number;
  critChance: number;
  critMul: number;
  /** explosive rounds: splash radius in metres (0 = off) */
  splashRadius: number;
  /** chain lightning: extra targets per proc (0 = off) */
  chain: number;
  /** cryo rounds: seconds a hit meteor is slowed (0 = off) */
  freeze: number;
  // rockets
  autoRocketLevel: number;
  rocketAmmoMax: number;
  rocketRechargeTime: number;
  rocketDamageMul: number;
  // escorts wanted (the fleet spawns ships to match)
  escorts: Record<EscortRole, number>;
  // defence
  maxShield: number;
  shieldRegen: number;
  startNovas: number;
  meteorSpeedMul: number;
  // economy / meta
  creditMul: number;
  /** raises the odds of rare/epic cards (Hangar: Lucky Charm) */
  cardLuck: number;
  levels: Partial<Record<UpgradeId, number>>;
}

export const createRunStats = (): RunStats => ({
  damageMul: 1,
  fireRateMul: 1,
  extraProjectiles: 0,
  projectileSpeedMul: 1,
  pierce: 0,
  critChance: 0,
  critMul: 2.5,
  splashRadius: 0,
  chain: 0,
  freeze: 0,
  autoRocketLevel: 0,
  rocketAmmoMax: GAME.rocketAmmoStart,
  rocketRechargeTime: GAME.rocketRechargeTime,
  rocketDamageMul: 1,
  escorts: { fighter: 0, laser: 0, healer: 0, rocket: 0 },
  maxShield: GAME.shieldStart,
  shieldRegen: GAME.shieldRegenStart,
  startNovas: GAME.startingNovas,
  meteorSpeedMul: 1,
  creditMul: 1,
  cardLuck: 0,
  levels: {},
});

/** World side-effects a card may trigger. Implemented by the Game. */
export interface UpgradeEffects {
  addEscort(role: EscortRole): void;
  repairShield(amount: number): void;
  addNovas(count: number): void;
  slowExistingMeteors(factor: number): void;
  refillRockets(): void;
}

export interface UpgradeCard {
  id: UpgradeId;
  icon: string;
  name: string;
  rarity: Rarity;
  maxLevel: number;
  describe(stats: RunStats): string;
  apply(stats: RunStats, fx: UpgradeEffects): void;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

const escortCard = (id: UpgradeId, role: EscortRole, rarity: Rarity): UpgradeCard => ({
  id, rarity, icon: ESCORTS[role].icon, name: ESCORTS[role].name, maxLevel: MAX_ESCORTS_PER_ROLE,
  describe: s => `${ESCORTS[role].description} (${s.escorts[role]} → ${s.escorts[role] + 1})`,
  apply: (s, fx) => { s.escorts[role] += 1; fx.addEscort(role); },
});

export const UPGRADE_CARDS: readonly UpgradeCard[] = [
  // ---- common -------------------------------------------------------------
  {
    id: 'damage', icon: '💥', name: 'Heavy Rounds', rarity: 'common', maxLevel: 8,
    describe: s => `+25% weapon damage (${pct(s.damageMul)} → ${pct(s.damageMul + 0.25)})`,
    apply: s => { s.damageMul += 0.25; },
  },
  {
    id: 'fireRate', icon: '⚡', name: 'Rapid Fire', rarity: 'common', maxLevel: 6,
    describe: () => '+25% fire rate on both guns',
    apply: s => { s.fireRateMul *= 1.25; },
  },
  {
    id: 'velocity', icon: '➶', name: 'Velocity', rarity: 'common', maxLevel: 3,
    describe: () => '+35% projectile speed: reach far meteors sooner',
    apply: s => { s.projectileSpeedMul *= 1.35; },
  },
  {
    id: 'shield', icon: '🛡️', name: 'Shield Boost', rarity: 'common', maxLevel: 5,
    describe: () => '+25 max shield and full repair',
    apply: (s, fx) => { s.maxShield += 25; fx.repairShield(Infinity); },
  },
  {
    id: 'repair', icon: '🔧', name: 'Repair Kit', rarity: 'common', maxLevel: 99,
    describe: () => 'Restore 50 shield right now',
    apply: (_s, fx) => { fx.repairShield(50); },
  },
  {
    id: 'regen', icon: '🔋', name: 'Nanobots', rarity: 'common', maxLevel: 4,
    describe: s => `Shield recharges faster (${s.shieldRegen.toFixed(1)} → ${(s.shieldRegen + 2).toFixed(1)}/s)`,
    apply: s => { s.shieldRegen += 2; },
  },
  {
    id: 'nova', icon: '🌀', name: 'Nova Charges', rarity: 'common', maxLevel: 99,
    describe: () => '+2 NOVA blasts',
    apply: (_s, fx) => { fx.addNovas(2); },
  },
  {
    id: 'slow', icon: '🧊', name: 'Gravity Brake', rarity: 'common', maxLevel: 3,
    describe: () => 'All meteors 15% slower',
    apply: (s, fx) => { s.meteorSpeedMul *= 0.85; fx.slowExistingMeteors(0.85); },
  },
  {
    id: 'rocketRack', icon: '🎒', name: 'Rocket Rack', rarity: 'common', maxLevel: 4,
    describe: s => `+2 rocket ammo (${s.rocketAmmoMax} → ${s.rocketAmmoMax + 2}) and a full reload`,
    apply: (s, fx) => { s.rocketAmmoMax += 2; fx.refillRockets(); },
  },
  // ---- rare ---------------------------------------------------------------
  {
    id: 'multishot', icon: '🔱', name: 'Multishot', rarity: 'rare', maxLevel: 4,
    describe: s => `+1 projectile per shot, fanned out (laser: +30% power) (${1 + s.extraProjectiles} → ${2 + s.extraProjectiles})`,
    apply: s => { s.extraProjectiles += 1; },
  },
  {
    id: 'piercing', icon: '🗡️', name: 'Piercing', rarity: 'rare', maxLevel: 3,
    describe: () => 'Shots punch through +1 extra target',
    apply: s => { s.pierce += 1; },
  },
  {
    id: 'crit', icon: '🎯', name: 'Critical Strike', rarity: 'rare', maxLevel: 4,
    describe: s => `${pct(s.critChance)} → ${pct(s.critChance + 0.12)} chance to deal ×${s.critMul} damage (ignores armour)`,
    apply: s => { s.critChance += 0.12; },
  },
  {
    id: 'explosive', icon: '🧨', name: 'Explosive Rounds', rarity: 'rare', maxLevel: 3,
    describe: s => `Hits explode: half damage to everything within ${(s.splashRadius || 1.5) + 1} m`,
    apply: s => { s.splashRadius = (s.splashRadius || 1.5) + 1; },
  },
  {
    id: 'cryo', icon: '❄️', name: 'Cryo Rounds', rarity: 'rare', maxLevel: 3,
    describe: s => `Hit meteors are slowed by 55% for ${(s.freeze || 1) + 1.5} s`,
    apply: s => { s.freeze = (s.freeze || 1) + 1.5; },
  },
  {
    id: 'autoRockets', icon: '🎇', name: 'Auto Rockets', rarity: 'rare', maxLevel: 5,
    describe: s => (s.autoRocketLevel ? 'More auto rockets, launched faster' : 'A launcher on your shoulder fires homing rockets on its own'),
    apply: s => { s.autoRocketLevel += 1; },
  },
  escortCard('fighter', 'fighter', 'rare'),
  escortCard('healer', 'healer', 'rare'),
  // ---- epic ---------------------------------------------------------------
  {
    id: 'chain', icon: '🌩️', name: 'Chain Lightning', rarity: 'epic', maxLevel: 3,
    describe: s => `Hits can arc lightning to ${s.chain + 2} nearby targets`,
    apply: s => { s.chain += 2; },
  },
  escortCard('laserShip', 'laser', 'epic'),
  escortCard('rocketShip', 'rocket', 'epic'),
  {
    id: 'overdrive', icon: '🔥', name: 'Overdrive', rarity: 'epic', maxLevel: 2,
    describe: () => '+40% damage and +25% fire rate, but −20 max shield',
    apply: s => { s.damageMul += 0.4; s.fireRateMul *= 1.25; s.maxShield = Math.max(40, s.maxShield - 20); },
  },
];

/** Cards whose feature isn't built yet (see docs/PROGRESS.md). They are never offered. */
export const PENDING_CARDS: ReadonlySet<UpgradeId> = new Set<UpgradeId>(['crit', 'explosive', 'cryo', 'chain', 'healer', 'laserShip', 'rocketShip', 'rocketRack']);

export const RARITY_WEIGHT: Record<Rarity, number> = { common: 10, rare: 4, epic: 1.5 };

export const getUpgradeCard = (id: UpgradeId): UpgradeCard => {
  const card = UPGRADE_CARDS.find(c => c.id === id);
  if (!card) throw new Error(`Unknown upgrade card: ${id}`);
  return card;
};

/** Random distinct cards the player hasn't maxed out yet, weighted by rarity (and luck). */
export function drawUpgradeCards(stats: RunStats, count = 3): UpgradeId[] {
  const pool = UPGRADE_CARDS.filter(c => !PENDING_CARDS.has(c.id) && (stats.levels[c.id] ?? 0) < c.maxLevel)
    .map(c => ({ id: c.id, weight: RARITY_WEIGHT[c.rarity] * (c.rarity === 'common' ? 1 : 1 + stats.cardLuck) }));
  const picked: UpgradeId[] = [];
  while (picked.length < count && pool.length) {
    let t = Math.random() * pool.reduce((sum, e) => sum + e.weight, 0);
    const index = pool.findIndex(e => (t -= e.weight) <= 0);
    picked.push(pool.splice(index < 0 ? pool.length - 1 : index, 1)[0].id);
  }
  return picked;
}
