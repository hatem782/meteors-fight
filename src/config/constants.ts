/** Degrees → radians multiplier. */
export const DEG = Math.PI / 180;

/**
 * Gameplay tuning knobs. Units: metres, seconds, metres per second.
 * Weapon, boss, level and shop numbers live in their own config files.
 */
export const GAME = {
  // threats
  spawnDistance: [65, 80] as const,
  playerHitRadius: 1,
  dangerEta: 5, // a threat this many seconds from impact counts as "danger"

  // player ship
  shieldStart: 100,
  shieldRegenStart: 3, // shield points per second
  shieldRegenDelay: 4, // seconds without being hit before the shield recharges
  startingNovas: 1,
  novaRadius: 35,
  novaExpandSpeed: 28,

  // manual rockets (ROCKET button)
  rocketAmmoStart: 2,
  rocketRechargeTime: 14, // seconds per rocket

  // scoring
  comboWindow: 2.5,
  maxCombo: 5,
  pointsPerHp: 30,
  /** credits earned per point of score (before the Salvage bonus) */
  creditsPerPoint: 0.1,

  // upgrade cards: first card at `firstUpgradeAt` points, then each step grows
  firstUpgradeAt: 300,
  upgradeStepBase: 450,
  upgradeStepGrowth: 300,

  // pauses between waves / before a boss (seconds)
  waveBreak: 3,
  bossWarning: 4,

  // HUD
  radarRange: 90,
} as const;
