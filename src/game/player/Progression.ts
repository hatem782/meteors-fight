import { GAME } from '../../config/constants';
import type { Meteor } from '../meteors/Meteor';

/**
 * Score, combo, kill count and upgrade-card milestones.
 * Crossing a milestone queues a card (`cardsPending`); the Game shows the card picker.
 */
export class Progression {
  score = 0;
  combo = 1;
  kills = 0;
  cardsTaken = 0;
  cardsPending = 0;
  private lastKillAt = -Infinity;
  private previousMilestone = 0;
  private nextMilestone: number = GAME.firstUpgradeAt;

  reset() {
    this.score = 0;
    this.combo = 1;
    this.kills = 0;
    this.cardsTaken = 0;
    this.cardsPending = 0;
    this.lastKillAt = -Infinity;
    this.previousMilestone = 0;
    this.nextMilestone = GAME.firstUpgradeAt;
  }

  /** Register a kill and return the points awarded. Points = 30 × colour × shape bonus × combo. */
  registerKill(meteor: Meteor, time: number): number {
    this.combo = time - this.lastKillAt < GAME.comboWindow ? Math.min(GAME.maxCombo, this.combo + 1) : 1;
    this.lastKillAt = time;
    this.kills++;
    const points = Math.round(GAME.pointsPerHp * meteor.maxHp * meteor.type.scoreMultiplier) * this.combo;
    this.addScore(points);
    return points;
  }

  update(time: number) {
    if (time - this.lastKillAt > GAME.comboWindow) this.combo = 1;
  }

  /** 0..1 progress toward the next card. */
  get upgradeProgress(): number {
    return Math.min(1, Math.max(0, (this.score - this.previousMilestone) / (this.nextMilestone - this.previousMilestone)));
  }

  takeCard() {
    this.cardsPending = Math.max(0, this.cardsPending - 1);
    this.cardsTaken++;
  }

  private addScore(points: number) {
    this.score += points;
    while (this.score >= this.nextMilestone) {
      this.cardsPending++;
      this.previousMilestone = this.nextMilestone;
      this.nextMilestone += GAME.upgradeStepBase + GAME.upgradeStepGrowth * (this.cardsTaken + this.cardsPending);
    }
  }
}
