/**
 * Layout of the Unity boss (Assets/Boss/BOSS.prefab + center.prefab), generated
 * from the prefab YAML and converted from Unity's left-handed axes (z negated,
 * quaternion x/y negated). Units are Unity metres; the boss scales it down.
 *
 * - core:    the planet in the middle (radius 18).
 * - shards:  the obelisk shell around the core; each takes one hit.
 * - turrets: the 4 large obelisks that shoot at the player; destroy them first.
 */
export type ShardColor = 'blue' | 'green' | 'orange' | 'purple';

export interface BossPiece {
  model: string;
  color: ShardColor;
  pos: [number, number, number];
  quat: [number, number, number, number];
  scale: number;
}

export const BOSS_CORE_RADIUS = 18;

export const BOSS_SHARDS: BossPiece[] = [
  { model: 'obelisk_1', color: 'blue', pos: [17.8, -0.7, -3.8], quat: [-0.3231, 0.0254, -0.6305, 0.7053], scale: 1 },
  { model: 'obelisk_1', color: 'green', pos: [0, -14.6, 12.4], quat: [0.9389, 0.0000, -0.0000, 0.3442], scale: 1 },
  { model: 'obelisk_1', color: 'blue', pos: [-8.9, 14.3, -7.9], quat: [-0.2099, -0.0604, 0.2698, 0.9378], scale: 1 },
  { model: 'obelisk_1', color: 'blue', pos: [16.7, -6.5, 4.8], quat: [0.2877, 0.0427, -0.7690, 0.5693], scale: 1 },
  { model: 'obelisk_1', color: 'orange', pos: [0, 15.47, 10.53], quat: [0.2943, 0.0000, -0.0000, 0.9557], scale: 1 },
  { model: 'obelisk_1', color: 'purple', pos: [0, 17.6, 0], quat: [-0.0000, -0.0000, 0.0000, 1.0000], scale: 1 },
  { model: 'obelisk_1', color: 'blue', pos: [0, -0.1, 18], quat: [0.7578, 0.0000, -0.0000, 0.6524], scale: 1 },
  { model: 'obelisk_1', color: 'purple', pos: [-17.02, 0, 0], quat: [-0.0000, -0.0000, 0.7071, 0.7071], scale: 1 },
  { model: 'obelisk_1', color: 'green', pos: [14.2, 11, 7.1], quat: [0.2223, -0.0369, -0.4542, 0.8619], scale: 1 },
  { model: 'obelisk_1', color: 'purple', pos: [-15.3, -12.5, 0.6], quat: [0.0730, -0.0184, 0.9000, 0.4294], scale: 1 },
  { model: 'obelisk_1', color: 'purple', pos: [17.04, 0, 0], quat: [-0.0000, -0.0000, -0.7071, 0.7071], scale: 1 },
  { model: 'obelisk_1', color: 'blue', pos: [-13.4, -4.8, 11.8], quat: [0.2987, 0.1986, 0.7364, 0.5737], scale: 1 },
  { model: 'obelisk_1', color: 'purple', pos: [-12.4, 2.3, -11.5], quat: [-0.3575, -0.1292, 0.5530, 0.7414], scale: 1 },
  { model: 'obelisk_1', color: 'purple', pos: [-12.5, 8.4, 10.8], quat: [0.2698, 0.1437, 0.4475, 0.8404], scale: 1 },
  { model: 'obelisk_1', color: 'orange', pos: [0, -0, -18.7], quat: [-0.7071, -0.0000, 0.0000, 0.7071], scale: 1 },
  { model: 'obelisk_1', color: 'orange', pos: [0, -14.9, -10.2], quat: [-0.9553, 0.0000, -0.0000, 0.2957], scale: 1 },
  { model: 'obelisk_1', color: 'blue', pos: [14.4, 9.6, -7.3], quat: [-0.3106, 0.0928, -0.4679, 0.8222], scale: 1 },
  { model: 'obelisk_1', color: 'orange', pos: [-8.63, 13.49, 5.68], quat: [0.2873, -0.0637, 0.2068, 0.9331], scale: 1 },
  { model: 'obelisk_1', color: 'blue', pos: [14.77, 1.5, 10.64], quat: [0.2909, -0.0024, -0.6716, 0.6814], scale: 1 },
  { model: 'obelisk_1', color: 'purple', pos: [-16.73, 7.66, 0], quat: [0.0000, 0.0000, 0.4754, 0.8798], scale: 1 },
];

export const BOSS_TURRETS: BossPiece[] = [
  { model: 'obelisk_5', color: 'purple', pos: [0, -30, 0], quat: [0.0000, 0.0000, -0.0000, 1.0000], scale: 2 },
  { model: 'obelisk_5', color: 'orange', pos: [0, 30, 0], quat: [0.0000, 0.0000, -0.0000, 1.0000], scale: 2 },
  { model: 'obelisk_5', color: 'green', pos: [-30, 0, 0], quat: [0.0000, 0.0000, -0.0000, 1.0000], scale: 2 },
  { model: 'obelisk_5', color: 'blue', pos: [30, 0, 0], quat: [0.0000, 0.0000, -0.0000, 1.0000], scale: 2 },
];
