import { DEG } from './constants';

/**
 * Primary weapons for the twin cannons. Bought and equipped in the Hangar.
 *
 * - `bolt`: projectiles that travel (and can be led onto moving targets)
 * - `rail`: instant hit-scan line that pierces everything on its path
 * - `beam`: continuous laser while the trigger is held; `damage` is per second
 *
 * All numbers are per gun. Card upgrades (damage, fire rate, multishot...) apply on top.
 */
export type WeaponId = 'blaster' | 'scatter' | 'plasma' | 'railgun' | 'laser';
export type WeaponKind = 'bolt' | 'rail' | 'beam';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  icon: string;
  description: string;
  /** Hangar price in credits (0 = owned from the start) */
  price: number;
  kind: WeaponKind;
  damage: number;
  /** shots per second, per gun (ignored for beams) */
  fireRate: number;
  /** projectiles per shot (fanned out by `spread`) */
  projectiles: number;
  spread: number;
  /** bolt speed, m/s */
  speed: number;
  /** bolt / beam colour */
  color: number;
  /** visual thickness multiplier */
  size: number;
  /** area damage radius on impact (0 = none) */
  splash: number;
  /** extra targets a shot passes through */
  pierce: number;
  range: number;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  blaster: {
    id: 'blaster', name: 'Twin Blaster', icon: '🔫', price: 0, kind: 'bolt',
    description: 'Reliable cyan bolts. Good all-rounder.',
    damage: 1, fireRate: 6, projectiles: 1, spread: 0, speed: 85, color: 0x22e6ff, size: 1, splash: 0, pierce: 0, range: 100,
  },
  scatter: {
    id: 'scatter', name: 'Scatter Cannon', icon: '🎆', price: 600, kind: 'bolt',
    description: '5 pellets per shot in a wide cone. Shreds swarms.',
    damage: 0.7, fireRate: 2.4, projectiles: 5, spread: 2.6 * DEG, speed: 75, color: 0xffb347, size: 0.8, splash: 0, pierce: 0, range: 95,
  },
  plasma: {
    id: 'plasma', name: 'Plasma Mortar', icon: '🟣', price: 1500, kind: 'bolt',
    description: 'Slow, heavy plasma orbs that explode on impact.',
    damage: 2.6, fireRate: 1.8, projectiles: 1, spread: 0, speed: 48, color: 0xff4dff, size: 2.8, splash: 3.2, pierce: 0, range: 100,
  },
  railgun: {
    id: 'railgun', name: 'Railgun', icon: '⚡', price: 2600, kind: 'rail',
    description: 'Instant beam that pierces every target in a line.',
    damage: 4, fireRate: 1, projectiles: 1, spread: 1.5 * DEG, speed: 0, color: 0xfff2a0, size: 1, splash: 0, pierce: 99, range: 120,
  },
  laser: {
    id: 'laser', name: 'Burn Laser', icon: '🔴', price: 4000, kind: 'beam',
    description: 'Hold to melt targets with a continuous beam.',
    damage: 5.5, fireRate: 0, projectiles: 1, spread: 0, speed: 0, color: 0xff3355, size: 1, splash: 0, pierce: 0, range: 100,
  },
};

export const WEAPON_LIST: readonly WeaponDef[] = Object.values(WEAPONS);
