import type { Exercise } from '../../domain/model/types';
import { STANDING } from './poses';

export const cerchiConLeBraccia: Exercise = {
  id: 'cerchi-con-le-braccia',
  name: 'Cerchi con le braccia',
  spokenName: 'Cerchi con le braccia',
  description: 'Grandi cerchi con le braccia tese. Scalda le spalle.',
  muscles: ['Deltoidi', 'Cuffia dei rotatori', 'Trapezio'],
  instructions: [
    'Parti in piedi, con le braccia lungo i fianchi.',
    'Fai un cerchio con le braccia tese: avanti, in alto, indietro, in basso.',
    'Poi fai un cerchio nel verso opposto.',
    'Muovi le braccia piano.',
  ],
  commonErrors: [
    'Spalle sollevate verso le orecchie.',
    'Schiena che si inarca.',
    'Movimento a scatti.',
  ],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep: 4,
  animation: {
    // Il ciclo interpola gli angoli: il braccio resta teso. Il secondo passo torna indietro.
    poses: {
      start: {
        ...STANDING,
        label: 'Cerchio in avanti',
        armN: { fk: [-90, -90] },
        armF: { fk: [-96, -96] },
      },
      turn: {
        ...STANDING,
        label: 'Cerchio indietro',
        armN: { fk: [270, 270] },
        armF: { fk: [264, 264] },
      },
    },
    cycle: [
      { pose: 'start', hold: 0.04 },
      { pose: 'turn', hold: 0.04 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['upperArm', 'forearm'],
  },
};
