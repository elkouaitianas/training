import type { Exercise } from '../../domain/model/types';

export const superman: Exercise = {
  id: 'superman',
  name: 'Superman',
  spokenName: 'Supermèn',
  description: 'Da prono sollevi braccia, petto e gambe. Allena la schiena.',
  muscles: ['Zona lombare', 'Glutei', 'Spalle'],
  instructions: [
    'Sdraiati a pancia in giù con le braccia avanti.',
    'Solleva insieme braccia, petto e gambe.',
    'Fermati un attimo in alto.',
    'Scendi piano.',
  ],
  commonErrors: [
    'Collo piegato indietro.',
    'Slancio.',
    'Movimento troppo ampio con dolore lombare.',
  ],
  level: 'principiante',
  equipment: 'tappetino',
  secondsPerRep: 3,
  harderId: 'nuoto-da-proni',
  animation: {
    poses: {
      down: {
        label: 'A terra',
        hip: [0, 9],
        torso: 0,
        head: 4,
        armN: { fk: [-1, 1] },
        armF: { fk: [-2, 0] },
        legN: { fk: [180, 180] },
        legF: { fk: [181, 181] },
        footN: 186,
        footF: 187,
      },
      up: {
        label: 'In alto',
        hip: [0, 9],
        torso: 15,
        head: 22,
        armN: { fk: [19, 23] },
        armF: { fk: [16, 20] },
        legN: { fk: [165, 162] },
        legF: { fk: [168, 165] },
        footN: 168,
        footF: 171,
      },
    },
    cycle: [
      { pose: 'down', hold: 0.12 },
      { pose: 'up', hold: 0.25 },
    ],
    repsPerCycle: 1,
    mat: true,
    focus: ['torso', 'upperArm', 'thigh'],
  },
};
