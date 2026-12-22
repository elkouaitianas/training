import type { Exercise } from '../../domain/model/types';
import { STANDING, HIGH_PLANK, PUSH_UP_DOWN } from './poses';

export const burpee: Exercise = {
  id: 'burpee',
  name: 'Burpee',
  spokenName: 'Bèrpi',
  description:
    'Accosciata, plank, flessione e salto in sequenza. Allena tutto il corpo e il fiato.',
  muscles: ['Quadricipiti', 'Glutei', 'Pettorali', 'Tricipiti', 'Core', 'Cardio'],
  instructions: [
    'Scendi in accosciata e appoggia le mani a terra.',
    'Porta indietro i piedi fino al plank.',
    'Fai una flessione.',
    'Riporta avanti i piedi e salta con le braccia in alto.',
    'Variante facilitata: porta indietro un piede alla volta, poi riporta avanti un piede alla volta. Alzati senza salto e senza flessione.',
  ],
  commonErrors: [
    'Bacino che cede nel plank.',
    'Schiena curva quando appoggi le mani.',
    'Atterraggio rigido.',
  ],
  level: 'avanzato',
  equipment: 'nessuna',
  secondsPerRep: 4,
  easierId: 'burpee-a-passi',
  animation: {
    poses: {
      crouch: {
        ...STANDING,
        label: 'Mani a terra',
        hip: [-10, 50],
        torso: 5,
        head: 18,
        armN: HIGH_PLANK.armN,
        armF: HIGH_PLANK.armF,
        legN: { ik: [2, 5], bend: 1, arc: 19 },
        legF: { ik: [-1, 5], bend: 1, arc: 19 },
      },
      plank: {
        ...HIGH_PLANK,
        label: 'Plank',
      },
      down: {
        ...PUSH_UP_DOWN,
        label: 'Flessione',
      },
      air: {
        ...STANDING,
        label: 'Salto',
        hip: [-1, 114],
        // `arcX`: nel salto e nel rientro i polsi girano davanti alle spalle.
        armN: { ik: [12, 221], bend: -1, arcX: 40 },
        armF: { ik: [7, 221], bend: -1, arcX: 40 },
        legN: { ik: [2, 29], bend: 1 },
        legF: { ik: [-3, 30], bend: 1 },
        footN: -55,
        footF: -55,
      },
    },
    // Ogni passo che tocca `crouch` sposta i piedi: l'arco vale solo per i salti.
    cycle: [
      { pose: 'crouch', hold: 0 },
      { pose: 'plank', hold: 0 },
      { pose: 'down', hold: 0 },
      { pose: 'plank', hold: 0 },
      { pose: 'crouch', hold: 0 },
      { pose: 'air', hold: 0.05 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['thigh', 'upperArm'],
  },
};
