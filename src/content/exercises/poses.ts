/**
 * Pose comuni a più esercizi (e la quadrupedia). Ogni posa è definita solo qui.
 */
import type { Pose } from '../../domain/model/types';

/** Posa comune «in piedi» (dal prototipo, squat). */
export const STANDING: Pose = {
  label: 'In piedi',
  hip: [-2, 90.8],
  torso: 89,
  head: 90,
  armN: { fk: [-92, -88] },
  armF: { fk: [-96, -92] },
  legN: { ik: [2, 5], bend: 1 },
  legF: { ik: [-1, 5], bend: 1 },
  footN: 0,
  footF: 0,
};

/** Posa «in piedi» con le mani in IK, per le clip che poi appoggiano le mani a terra. */
export const STANDING_HANDS_DOWN: Pose = {
  ...STANDING,
  armN: { ik: [0, 86], bend: -1 },
  armF: { ik: [-4, 86], bend: -1 },
};

/** Posa comune «plank alto» (dal prototipo, push-up). */
export const HIGH_PLANK: Pose = {
  label: 'Braccia distese',
  hip: [-8.6, 41.1],
  torso: 18.4,
  head: 22,
  armN: { ik: [41, 0], bend: -1 },
  armF: { ik: [38, 0], bend: -1 },
  legN: { ik: [-91, 14], bend: 1 },
  legF: { ik: [-93, 14], bend: 1 },
  footN: -70,
  footF: -70,
};

/** Petto vicino a terra (dal prototipo, push-up). */
export const PUSH_UP_DOWN: Pose = {
  ...HIGH_PLANK,
  label: 'Petto vicino a terra',
  hip: [-4.4, 19],
  torso: 3.4,
  head: 8,
};

/** Posa comune «supino, ginocchia piegate, piedi a terra». */
export const SUPINE_KNEES_BENT: Pose = {
  label: 'Schiena a terra',
  hip: [10, 10],
  torso: 180,
  head: 176,
  armN: { fk: [-5, -3] },
  armF: { fk: [-6, -4] },
  legN: { ik: [50, 5], bend: 1 },
  legF: { ik: [47, 5], bend: 1 },
  footN: 0,
  footF: 0,
};

/** Posa comune «quadrupedia»: ginocchia sotto i fianchi, mani sotto le spalle. */
export const QUADRUPED: Pose = {
  label: 'Quattro zampe',
  hip: [-30, 50],
  torso: 8,
  head: 0,
  armN: { ik: [26, 5], bend: -1 },
  armF: { ik: [22, 5], bend: -1 },
  legN: { fk: [270, 180] },
  legF: { fk: [270, 180] },
  footN: 180,
  footF: 180,
};

/** Partenza comune ai due V-up. */
export const SUPINE_EXTENDED: Pose = {
  ...SUPINE_KNEES_BENT,
  label: 'Corpo disteso',
  head: 180,
  armN: { fk: [180, 180] },
  armF: { fk: [178, 178] },
  legN: { fk: [-3, -3] },
  legF: { fk: [-2, -2] },
};
