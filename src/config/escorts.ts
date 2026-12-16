/**
 * Escort ships that fly around you. Gained from upgrade cards (or the Hangar's
 * Escort Bay). Models come from public/models/ships.glb (the Unity low-poly
 * spaceships); `accent` recolours their glowing parts so each role is easy to spot.
 */
export type EscortRole = 'fighter' | 'laser' | 'healer' | 'rocket';

export interface EscortDef {
  role: EscortRole;
  name: string;
  icon: string;
  description: string;
  /** index of the ship in ships.glb */
  model: number;
  accent: number;
  /** seconds between attacks / heals */
  interval: number;
}

export const ESCORTS: Record<EscortRole, EscortDef> = {
  fighter: { role: 'fighter', name: 'Fighter', icon: '🛸', model: 2, accent: 0x5cff7a, interval: 0.55, description: 'Shoots green bolts at the most urgent threat.' },
  laser:   { role: 'laser',   name: 'Laser Frigate', icon: '🔦', model: 1, accent: 0x4de8ff, interval: 0, description: 'Locks a laser beam from the ship onto a target.' },
  healer:  { role: 'healer',  name: 'Medic Ship', icon: '💚', model: 3, accent: 0x7dffb0, interval: 3, description: 'Beams shield energy back to you every few seconds.' },
  rocket:  { role: 'rocket',  name: 'Rocket Carrier', icon: '🚀', model: 0, accent: 0xffd23a, interval: 2.6, description: 'Fires homing rockets with an area blast.' },
};

/** Most escorts of one role you can have. */
export const MAX_ESCORTS_PER_ROLE = 2;

export const ESCORT_ROLES = Object.keys(ESCORTS) as EscortRole[];
