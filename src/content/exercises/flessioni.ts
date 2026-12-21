import type { Exercise, Pose } from '../../domain/model/types';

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

export const flessioni: Exercise = {
  id: 'flessioni',
  name: 'Flessioni',
  spokenName: 'Flessioni',
  description: 'Piegamenti sulle braccia con il corpo in linea. Allenano petto e braccia.',
  muscles: ['Pettorali', 'Tricipiti', 'Deltoidi anteriori', 'Core'],
  instructions: [
    'Metti le mani sotto le spalle.',
    'Tieni il corpo in linea dalla testa ai talloni.',
    'Scendi piegando i gomiti a circa 45° dal busto.',
    'Spingi fino a distendere le braccia.',
  ],
  commonErrors: ['Bacino che cede verso il basso.', 'Gomiti aperti a 90°.', 'Movimento parziale.'],
  level: 'intermedio',
  equipment: 'nessuna',
  secondsPerRep: 2.5,
  easierId: 'flessioni-sulle-ginocchia',
  animation: {
    poses: {
      up: HIGH_PLANK,
      down: PUSH_UP_DOWN,
    },
    cycle: [
      { pose: 'up', hold: 0.18 },
      { pose: 'down', hold: 0.08 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['torso', 'upperArm', 'forearm'],
  },
};
