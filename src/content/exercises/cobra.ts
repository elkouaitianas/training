import type { Exercise } from '../../domain/model/types';

export const cobra: Exercise = {
  id: 'cobra',
  name: 'Cobra',
  spokenName: 'Cobra',
  description: 'Da prono sollevi il petto con le mani a terra. Allunga l’addome.',
  muscles: ['Addome', 'Zona lombare', 'Pettorali'],
  instructions: [
    'Sdraiati a pancia in giù con le mani sotto le spalle.',
    'Spingi piano e solleva il petto.',
    'Tieni il bacino a terra.',
    'Tieni le spalle lontane dalle orecchie e respira.',
  ],
  commonErrors: [
    'Bacino che si stacca da terra.',
    'Spinta forte con dolore lombare.',
    'Testa troppo indietro.',
  ],
  level: 'principiante',
  equipment: 'tappetino',
  secondsPerRep: 5,
  animation: {
    poses: {
      exhale: {
        label: 'Espira',
        hip: [0, 8],
        torso: 40,
        head: 55,
        armN: { ik: [42, 4], bend: -1 },
        armF: { ik: [39, 4], bend: -1 },
        legN: { fk: [180, 180] },
        legF: { fk: [181, 181] },
        footN: 186,
        footF: 187,
      },
      inhale: {
        label: 'Inspira',
        hip: [0, 8],
        torso: 45,
        head: 64,
        armN: { ik: [42, 4], bend: -1 },
        armF: { ik: [39, 4], bend: -1 },
        legN: { fk: [180, 180] },
        legF: { fk: [181, 181] },
        footN: 186,
        footF: 187,
      },
    },
    cycle: [
      { pose: 'exhale', hold: 0.15 },
      { pose: 'inhale', hold: 0.15 },
    ],
    repsPerCycle: 1,
    mat: true,
    focus: ['torso'],
  },
};
