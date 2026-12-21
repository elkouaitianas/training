import type { Exercise } from '../../domain/model/types';

export const gattoEMucca: Exercise = {
  id: 'gatto-e-mucca',
  name: 'Gatto e mucca',
  spokenName: 'Gatto e mucca',
  description: 'A quattro zampe alterni schiena arrotondata e inarcata. Muove la colonna.',
  muscles: ['Colonna', 'Core', 'Spalle'],
  instructions: [
    'Mettiti a quattro zampe, mani sotto le spalle e ginocchia sotto i fianchi.',
    'Gatto: arrotonda la schiena e porta il mento al petto.',
    'Mucca: abbassa la pancia e guarda avanti.',
    'Muoviti con il respiro.',
  ],
  commonErrors: ['Movimento solo con il collo.', 'Gomiti bloccati con forza.', 'Movimento veloce.'],
  level: 'principiante',
  equipment: 'tappetino',
  secondsPerRep: 6,
  animation: {
    poses: {
      cat: {
        label: 'Gatto: espira',
        hip: [-23.9, 49.6],
        torso: 15,
        head: -60,
        armN: { ik: [26, 5], bend: -1 },
        armF: { ik: [22, 5], bend: -1 },
        legN: { fk: [262, 180] },
        legF: { fk: [262, 180] },
        footN: 180,
        footF: 180,
      },
      cow: {
        label: 'Mucca: inspira',
        hip: [-34.6, 49.8],
        torso: 1,
        head: 55,
        armN: { ik: [26, 5], bend: -1 },
        armF: { ik: [22, 5], bend: -1 },
        legN: { fk: [276, 180] },
        legF: { fk: [276, 180] },
        footN: 180,
        footF: 180,
      },
    },
    cycle: [
      { pose: 'cat', hold: 0.2 },
      { pose: 'cow', hold: 0.2 },
    ],
    repsPerCycle: 1,
    mat: true,
    focus: ['torso'],
  },
};
