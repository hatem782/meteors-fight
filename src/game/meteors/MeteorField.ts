import * as THREE from 'three';
import type { Sfx } from '../audio/Sfx';
import { explode, sparks } from '../effects/explosions';
import type { Particles } from '../engine/Particles';
import { getSettings } from '../../state/settingsStore';
import { Meteor, type MeteorSpawn } from './Meteor';

export interface MeteorFieldEvents {
  /** a meteor was destroyed; `byPlayer` is false when it was cleared (e.g. game over) */
  onDestroyed(meteor: Meteor, byPlayer: boolean): void;
  /** a meteor reached the player */
  onImpact(meteor: Meteor): void;
}

/**
 * Owns every live meteor: spawning, moving, damaging, destroying.
 * Weapons never remove meteors themselves; they call `damage()` or `destroy()`.
 */
export class MeteorField {
  meteors: Meteor[] = [];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly particles: Particles,
    private readonly sfx: Sfx,
    private readonly events: MeteorFieldEvents,
  ) {}

  get alive(): readonly Meteor[] {
    return this.meteors;
  }

  spawn(spawn: MeteorSpawn): Meteor {
    const meteor = new Meteor(spawn, getSettings().models);
    this.scene.add(meteor.group);
    this.meteors.push(meteor);
    return meteor;
  }

  /** Applies damage at a point; destroys the meteor when it runs out of hits. */
  damage(meteor: Meteor, amount: number, at: THREE.Vector3) {
    if (meteor.dead) return;
    meteor.hp -= amount * (1 - meteor.type.armor);
    meteor.flashHit();
    sparks(this.particles, at, meteor.tier.glowColor);
    if (meteor.hp <= 0) {
      this.destroy(meteor, true);
    } else {
      meteor.repaint();
      this.sfx.hitTick(at);
    }
  }

  destroy(meteor: Meteor, byPlayer: boolean) {
    if (meteor.dead) return;
    meteor.dead = true;
    explode(this.particles, meteor.position, meteor.radius, meteor.tier.glowColor);
    this.sfx.explosion(meteor.radius, meteor.position);
    this.events.onDestroyed(meteor, byPlayer);
    meteor.dispose(this.scene);
  }

  /** Moves everything and resolves impacts. */
  update(dt: number, time: number) {
    for (const meteor of this.meteors) {
      if (meteor.dead) continue;
      meteor.update(dt, time, this.particles);
      if (meteor.reachedPlayer) {
        meteor.dead = true;
        explode(this.particles, meteor.position, 0.35, meteor.tier.glowColor);
        this.events.onImpact(meteor);
        meteor.dispose(this.scene);
      }
    }
    this.meteors = this.meteors.filter(m => !m.dead);
  }

  /** Seconds until the next impact (Infinity when the sky is clear). */
  soonestImpact(): number {
    let min = Infinity;
    for (const m of this.meteors) if (!m.dead) min = Math.min(min, m.eta);
    return min;
  }

  /** The not-yet-dead meteor that will hit first, optionally skipping some. */
  mostUrgent(exclude?: ReadonlySet<Meteor>): Meteor | null {
    let best: Meteor | null = null;
    for (const m of this.meteors) {
      if (m.dead || exclude?.has(m)) continue;
      if (!best || m.eta < best.eta) best = m;
    }
    return best;
  }

  scaleAllSpeeds(factor: number) {
    for (const m of this.meteors) m.scaleSpeed(factor);
  }

  /** Remove everything (with explosions) without awarding points. */
  clear() {
    for (const m of this.meteors) this.destroy(m, false);
    this.meteors = [];
  }
}
