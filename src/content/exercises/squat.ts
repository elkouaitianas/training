import type { Exercise, Pose } from '../../domain/model/types';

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

export const squat: Exercise = {
  id: 'squat',
  name: 'Squat',
  spokenName: 'Scuòt',
  description: 'Piegamento sulle gambe a corpo libero. Allena cosce e glutei.',
  muscles: ['Quadricipiti', 'Glutei', 'Femorali', 'Core'],
  instructions: [
    'Metti i piedi alla larghezza delle spalle, con le punte un poco aperte.',
    'Spingi i fianchi indietro e scendi come per sederti.',
    'Porta le cosce parallele al pavimento.',
    'Risali spingendo sui talloni.',
  ],
  commonErrors: [
    'Talloni che si sollevano.',
    'Ginocchia che cedono verso l’interno.',
    'Schiena curva.',
  ],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep: 2.5,
  harderId: 'squat-con-salto',
  animation: {
    poses: {
      up: STANDING,
      down: {
        ...STANDING,
        label: 'Cosce parallele',
        hip: [-25, 51],
        torso: 50,
        head: 70,
        armN: { fk: [8, 6] },
        armF: { fk: [4, 2] },
      },
    },
    cycle: [
      { pose: 'up', hold: 0.15 },
      { pose: 'down', hold: 0.12 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['thigh', 'shin'],
  },
};
