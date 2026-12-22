import type { Exercise, Pose } from '../../domain/model/types';
import { QUADRUPED } from './poses';

const reach: Pose['armF'] = { ik: [79, 58], bend: -1 };
const extend: Pose['legN'] = { fk: [180, 180] };

export const birdDog: Exercise = {
  id: 'bird-dog',
  name: 'Bird dog',
  spokenName: 'Bèrd dog',
  description:
    'Estensione del braccio e della gamba opposta a quattro zampe. Allena la stabilità del tronco.',
  muscles: ['Core', 'Glutei', 'Muscoli della schiena'],
  instructions: [
    'Mettiti a quattro zampe con le mani sotto le spalle.',
    'Allinea le ginocchia ai fianchi.',
    'Tendi indietro la gamba destra e in avanti il braccio sinistro.',
    'Mantieni il bacino orizzontale.',
    'Torna lentamente a quattro zampe.',
    'Alterna i lati.',
    'Conta un’estensione per ripetizione.',
    'Fermati se senti dolore ai polsi o alle ginocchia.',
  ],
  commonErrors: ['Schiena inarcata.', 'Bacino ruotato.', 'Testa sollevata.'],
  level: 'principiante',
  equipment: 'tappetino',
  secondsPerRep: 4,
  measure: 'reps',
  animation: {
    poses: {
      base: QUADRUPED,
      right: { ...QUADRUPED, label: 'Gamba destra', armF: reach, legN: extend },
      left: { ...QUADRUPED, label: 'Gamba sinistra', armN: reach, legF: extend },
    },
    cycle: [
      { pose: 'base', hold: 0.1 },
      { pose: 'right', hold: 0.4 },
      { pose: 'base', hold: 0.1 },
      { pose: 'left', hold: 0.4 },
    ],
    repsPerCycle: 2,
    mat: true,
    focus: ['torso', 'thigh'],
  },
};
