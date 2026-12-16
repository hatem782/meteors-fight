import { GAME } from '../../config/constants';
import type { RunStats as UpgradeStats } from '../../config/upgrades';

/** The player's shield and NOVA charges. */
export class PlayerShip {
  shield: number = GAME.shieldStart;
  novas: number = GAME.startingNovas;
  private lastHitAt = -Infinity;

  reset() {
    this.shield = GAME.shieldStart;
    this.novas = GAME.startingNovas;
    this.lastHitAt = -Infinity;
  }

  /** Returns true when the shield is gone (game over). */
  takeHit(damage: number, time: number): boolean {
    this.shield = Math.max(0, this.shield - damage);
    this.lastHitAt = time;
    return this.shield <= 0;
  }

  heal(amount: number, stats: UpgradeStats) {
    this.shield = Math.min(stats.maxShield, this.shield + amount);
  }

  /** Recharges after a few seconds without being hit. */
  update(dt: number, time: number, stats: UpgradeStats) {
    if (time - this.lastHitAt > GAME.shieldRegenDelay) this.heal(stats.shieldRegen * dt, stats);
  }
}
