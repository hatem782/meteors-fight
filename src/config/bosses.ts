/**
 * Bosses. All of them are built from the Unity boss layout (config/bossLayout.ts):
 * a planet core, a shell of obelisk shards and up to 4 big obelisk turrets.
 *
 * Fight (same rules as the Unity game):
 *   1. ARMED  – the core is shielded; destroy the turrets (they shoot energy orbs at you).
 *   2. ARMOR  – turrets gone: the boss starts moving toward you; break the shards.
 *   3. CORE   – shell gone: the core is exposed and charges faster. Destroy it.
 * If the boss reaches you it deals `ramDamage` and is knocked back.
 */
export type BossId = 'sentinel' | 'warden' | 'hive' | 'titan';

export interface BossDef {
  id: BossId;
  name: string;
  subtitle: string;
  /** Unity metres → game metres */
  scale: number;
  /** spawn distance in metres */
  distance: number;
  /** which turrets of the layout to use (0 bottom, 1 top, 2 left, 3 right) */
  turrets: readonly number[];
  /** how many shards of the layout to use */
  shards: number;
  turretHp: number;
  shardHp: number;
  coreHp: number;
  coreColor: number;
  /** seconds between shots, per turret */
  fireInterval: number;
  projectileSpeed: number;
  projectileDamage: number;
  /** seconds between meteor minions launched from the core (0 = never) */
  minionInterval: number;
  /** approach speed in the ARMOR and CORE phases (m/s) */
  approachSpeed: readonly [armor: number, core: number];
  ramDamage: number;
  /** credits for destroying it */
  reward: number;
}

export const BOSSES: Record<BossId, BossDef> = {
  sentinel: {
    id: 'sentinel', name: 'CRYSTAL SENTINEL', subtitle: 'Destroy its 2 turrets, then break the shell',
    scale: 0.15, distance: 42, turrets: [2, 3], shards: 8,
    turretHp: 6, shardHp: 1, coreHp: 18, coreColor: 0x3d8bff,
    fireInterval: 4.6, projectileSpeed: 6.5, projectileDamage: 6, minionInterval: 0,
    approachSpeed: [0.6, 1.4], ramDamage: 30, reward: 150,
  },
  warden: {
    id: 'warden', name: 'OBELISK WARDEN', subtitle: '4 turrets guard the core',
    scale: 0.17, distance: 46, turrets: [0, 1, 2, 3], shards: 20,
    turretHp: 9, shardHp: 1.5, coreHp: 34, coreColor: 0xb44cff,
    fireInterval: 4.2, projectileSpeed: 7.5, projectileDamage: 8, minionInterval: 0,
    approachSpeed: [0.7, 1.6], ramDamage: 40, reward: 300,
  },
  hive: {
    id: 'hive', name: 'HIVE MOTHER', subtitle: 'Launches meteor swarms from its core',
    scale: 0.19, distance: 50, turrets: [0, 1, 2, 3], shards: 16,
    turretHp: 13, shardHp: 2.5, coreHp: 55, coreColor: 0x3cff6a,
    fireInterval: 3.8, projectileSpeed: 8, projectileDamage: 9, minionInterval: 7,
    approachSpeed: [0.8, 1.8], ramDamage: 50, reward: 500,
  },
  titan: {
    id: 'titan', name: 'VOID TITAN', subtitle: 'The final guardian',
    scale: 0.22, distance: 54, turrets: [0, 1, 2, 3], shards: 23,
    turretHp: 20, shardHp: 3.5, coreHp: 95, coreColor: 0xff3a3a,
    fireInterval: 2.8, projectileSpeed: 9.5, projectileDamage: 12, minionInterval: 5.5,
    approachSpeed: [0.9, 2.1], ramDamage: 65, reward: 800,
  },
};

export const BOSS_COLORS = {
  blue: 0x3d8bff,
  green: 0x3cff6a,
  orange: 0xff9a2a,
  purple: 0xc070ff,
} as const;
