import type { Exercise } from '../../domain/model/types';
import { STANDING } from './poses';

export const affondi: Exercise = {
  id: 'affondi',
  name: 'Affondi',
  spokenName: 'Affondi',
  description: 'Affondo indietro a gambe alternate. Allena cosce e glutei e migliora l’equilibrio.',
  muscles: ['Quadricipiti', 'Glutei', 'Femorali', 'Core'],
  instructions: [
    'Parti in piedi.',
    'Porta indietro il piede destro e piega le ginocchia.',
    'Avvicina il ginocchio dietro al pavimento.',
    'Spingi sul piede davanti e torna in piedi.',
    'Cambia gamba a ogni ripetizione.',
  ],
  commonErrors: [
    'Ginocchio davanti che supera molto la punta del piede.',
    'Busto piegato in avanti.',
    'Passo troppo corto.',
  ],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep: 3,
  easierId: 'affondi-sul-posto',
  harderId: 'affondi-saltati',
  animation: {
    poses: {
      stand: STANDING,
      backN: {
        ...STANDING,
        label: 'Gamba destra indietro',
        hip: [-36, 49],
        legN: { ik: [-80, 15], bend: 1, arc: 14 },
        footN: -45,
      },
      backF: {
        ...STANDING,
        label: 'Gamba sinistra indietro',
        hip: [-34, 49],
        legF: { ik: [-80, 15], bend: 1, arc: 14 },
        footF: -45,
      },
    },
    cycle: [
      { pose: 'stand', hold: 0.1 },
      { pose: 'backN', hold: 0.15 },
      { pose: 'stand', hold: 0.1 },
      { pose: 'backF', hold: 0.15 },
    ],
    repsPerCycle: 2,
    mat: false,
    focus: ['thigh', 'shin'],
  },
};
