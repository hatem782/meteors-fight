/** Degrees → radians multiplier. */
export const DEG = Math.PI / 180;

/**
 * Gameplay tuning knobs. Units: metres, seconds, metres per second.
 * Change numbers here to rebalance the game; nothing else needs to be touched.
 */
export const GAME = {
  // player weapons
  boltSpeed: 85,
  gunFireRate: 6, // shots per second, per gun
  multishotSpread: 2.2 * DEG, // angle between bolts of one multishot volley
  wingmanFireInterval: 0.55,

  // threats
  spawnDistance: [65, 80] as const,
  playerHitRadius: 1,
  dangerEta: 5, // a meteor this many seconds from impact counts as "danger"
  swarmFromWave: 3,
  swarmChance: 0.25,

  // player ship
  shieldStart: 100,
  shieldRegenDelay: 4, // seconds without being hit before the shield recharges
  startingNovas: 2,
  novaRadius: 35,
  novaExpandSpeed: 28,

  // scoring
  comboWindow: 2.5,
  maxCombo: 5,
  pointsPerHp: 30,

  // upgrade cards: first card at `firstUpgradeAt` points, then each step grows
  firstUpgradeAt: 300,
  upgradeStepBase: 450,
  upgradeStepGrowth: 300,

  // HUD
  radarRange: 90,
} as const;
