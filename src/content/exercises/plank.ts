import type { Exercise } from '../../domain/model/types';

export const plank: Exercise = {
  id: 'plank',
  name: 'Plank',
  spokenName: 'Plènk',
  description: 'Tenuta sugli avambracci con il corpo in linea. Allena il core.',
  muscles: ['Core', 'Retto addominale', 'Spalle', 'Glutei'],
  instructions: [
    'Appoggia gli avambracci a terra, con i gomiti sotto le spalle.',
    'Solleva il corpo sulle punte dei piedi.',
    'Tieni una linea dalla testa ai talloni.',
    'Contrai addome e glutei e respira.',
  ],
  commonErrors: ['Bacino che cede.', 'Glutei troppo alti.', 'Fiato trattenuto.'],
  level: 'principiante',
  equipment: 'tappetino',
  secondsPerRep: 4,
  animation: {
    poses: {
      exhale: {
        label: 'Espira',
        hip: [-13.4, 27.1],
        torso: 8.75,
        head: 10,
        armN: { fk: [-90, 0] },
        armF: { fk: [-92, -2] },
        legN: { ik: [-98.4, 14], bend: 1 },
        legF: { ik: [-98.4, 14], bend: 1 },
        footN: -70,
        footF: -70,
      },
      inhale: {
        label: 'Inspira',
        hip: [-13.9, 30],
        torso: 5.5,
        head: 18,
        armN: { fk: [-90, 0] },
        armF: { fk: [-92, -2] },
        legN: { ik: [-98.4, 14], bend: 1 },
        legF: { ik: [-98.4, 14], bend: 1 },
        footN: -70,
        footF: -70,
      },
    },
    cycle: [
      { pose: 'exhale', hold: 0.1 },
      { pose: 'inhale', hold: 0.1 },
    ],
    repsPerCycle: 1,
    mat: true,
    focus: ['torso'],
  },
};
