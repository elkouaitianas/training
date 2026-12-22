import type { Exercise } from '../../domain/model/types';
import { HIGH_PLANK } from './poses';

export const scalatore: Exercise = {
  id: 'scalatore',
  name: 'Scalatore (mountain climber)',
  spokenName: 'Scalatore',
  description: 'Dal plank alto porti le ginocchia al petto, una alla volta. Unisce core e fiato.',
  muscles: ['Core', 'Flessori dell’anca', 'Spalle', 'Cardio'],
  instructions: [
    'Parti in plank alto, con le mani sotto le spalle.',
    'Porta un ginocchio verso il petto.',
    'Alterna le gambe con ritmo veloce.',
    'Variante facilitata: porta un ginocchio avanti alla volta, lentamente.',
  ],
  commonErrors: ['Bacino troppo alto.', 'Spalle oltre le mani.', 'Piede che non torna indietro.'],
  level: 'intermedio',
  equipment: 'tappetino',
  secondsPerRep: 0.9,
  easierId: 'scalatore-a-passi',
  animation: {
    poses: {
      nearIn: {
        ...HIGH_PLANK,
        label: 'Ginocchio destro',
        hip: [-10, 47],
        torso: 11.7,
        head: 18,
        legN: { ik: [-10, 14], bend: 1, arc: 24 },
        legF: { ik: [-89, 14], bend: 1, arc: 24 },
        footN: -55,
      },
      farIn: {
        ...HIGH_PLANK,
        label: 'Ginocchio sinistro',
        hip: [-10, 47],
        torso: 11.7,
        head: 18,
        legN: { ik: [-89, 14], bend: 1, arc: 24 },
        legF: { ik: [-12, 14], bend: 1, arc: 24 },
        footF: -55,
      },
    },
    cycle: [
      { pose: 'nearIn', hold: 0.05 },
      { pose: 'farIn', hold: 0.05 },
    ],
    repsPerCycle: 2,
    mat: true,
    focus: ['torso', 'thigh', 'shin'],
  },
};
