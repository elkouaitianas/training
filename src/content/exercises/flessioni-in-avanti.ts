import type { Exercise } from '../../domain/model/types';
import { HIGH_PLANK, PUSH_UP_DOWN } from './poses';

export const flessioniInAvanti: Exercise = {
  id: 'flessioni-in-avanti',
  name: 'Flessioni in avanti (pseudo planche)',
  spokenName: 'Flessioni in avanti',
  description: 'Porti le spalle oltre le mani. Aumenti il lavoro delle spalle e dei tricipiti.',
  muscles: ['Spalle', 'Tricipiti', 'Pettorali', 'Core'],
  instructions: [
    'Parti sulle mani e sulle punte dei piedi.',
    'Orienta le dita un poco verso l’esterno.',
    'Porta le spalle oltre le mani senza dolore ai polsi.',
    'Piega i gomiti vicino al busto.',
    'Risali mantenendo il corpo teso e le spalle avanti.',
  ],
  commonErrors: ['Spalle che arretrano.', 'Bacino che cede.', 'Carico eccessivo sui polsi.'],
  level: 'avanzato',
  equipment: 'nessuna',
  secondsPerRep: 3,
  measure: 'reps',
  easierId: 'flessioni',
  animation: {
    poses: {
      up: {
        ...HIGH_PLANK,
        label: 'Spalle avanti',
        hip: [-8, 39],
        torso: 17,
        armN: { ik: [23, 0], bend: -1 },
        armF: { ik: [20, 0], bend: -1 },
      },
      down: {
        ...PUSH_UP_DOWN,
        label: 'Gomiti vicini',
        armN: { ik: [23, 0], bend: -1 },
        armF: { ik: [20, 0], bend: -1 },
      },
    },
    cycle: [
      { pose: 'up', hold: 0.1 },
      { pose: 'down', hold: 0.1 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['upperArm', 'forearm', 'torso'],
  },
};
