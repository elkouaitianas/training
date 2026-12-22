import type { Exercise, Pose } from '../../domain/model/types';
import { HIGH_PLANK } from './poses';
const touch: Pose['armN'] = { ik: [38, 54], bend: -1 };
export const plankToccoSpalle: Exercise = {
  id: 'plank-tocco-spalle',
  name: 'Plank con tocco spalle',
  spokenName: 'Plènk con tocco spalle',
  description: 'Tocchi alternati alla spalla opposta. Allena l’addome a resistere alla rotazione.',
  muscles: ['Core', 'Spalle', 'Tricipiti'],
  instructions: [
    'Parti in plank alto con le mani sotto le spalle.',
    'Allarga i piedi poco oltre le spalle.',
    'Tocca la spalla sinistra con la mano destra.',
    'Tieni fermo il bacino.',
    'Riappoggia la mano.',
    'Alterna le mani.',
    'Conta un tocco per ripetizione.',
    'Fermati se senti dolore ai polsi o alle spalle.',
  ],
  commonErrors: ['Bacino che oscilla.', 'Collo piegato indietro.', 'Fiato trattenuto.'],
  level: 'intermedio',
  equipment: 'tappetino',
  secondsPerRep: 2,
  measure: 'reps',
  easierId: 'plank',
  animation: {
    poses: {
      base: HIGH_PLANK,
      right: { ...HIGH_PLANK, label: 'Mano destra', armN: touch },
      left: { ...HIGH_PLANK, label: 'Mano sinistra', armF: touch },
    },
    cycle: [
      { pose: 'base', hold: 0.1 },
      { pose: 'right', hold: 0.1 },
      { pose: 'base', hold: 0.1 },
      { pose: 'left', hold: 0.1 },
    ],
    repsPerCycle: 2,
    mat: true,
    focus: ['torso', 'upperArm'],
  },
};
