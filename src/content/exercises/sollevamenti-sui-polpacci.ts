import type { Exercise } from '../../domain/model/types';
import { STANDING } from './poses';

export const sollevamentiSuiPolpacci: Exercise = {
  id: 'sollevamenti-sui-polpacci',
  name: 'Sollevamenti sui polpacci',
  spokenName: 'Polpacci',
  description: 'Sali sulle punte e scendi piano. Allena i polpacci.',
  muscles: ['Polpacci', 'Caviglie', 'Core'],
  instructions: [
    'Parti in piedi con i piedi vicini.',
    'Sali sulle punte più in alto che puoi.',
    'Fermati un attimo in alto.',
    'Scendi piano fino a toccare con i talloni.',
  ],
  commonErrors: ['Rimbalzo veloce.', 'Caviglie che ruotano verso l’esterno.', 'Busto che oscilla.'],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep: 2,
  harderId: 'polpacci-su-una-gamba',
  animation: {
    poses: {
      down: { ...STANDING, label: 'Talloni a terra' },
      up: {
        ...STANDING,
        label: 'Sulle punte',
        hip: [1.2, 99],
        legN: { ik: [4.3, 13], bend: 1 },
        legF: { ik: [1.3, 13], bend: 1 },
        footN: -32,
        footF: -32,
      },
    },
    cycle: [
      { pose: 'down', hold: 0.12 },
      { pose: 'up', hold: 0.25 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['shin'],
  },
};
