import type { Exercise } from '../../domain/model/types';
import { HIGH_PLANK, PUSH_UP_DOWN } from './flessioni';
import { STANDING, STANDING_HANDS_DOWN } from './squat';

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
  animation: {
    poses: {
      stand: STANDING_HANDS_DOWN,
      crouch: {
        ...STANDING,
        label: 'Mani a terra',
        hip: [-10, 40],
        torso: 20,
        head: 30,
        armN: HIGH_PLANK.armN,
        armF: HIGH_PLANK.armF,
      },
      hop: {
        ...STANDING,
        label: 'Salto indietro',
        hip: [-8, 52],
        torso: 5,
        head: 16,
        armN: HIGH_PLANK.armN,
        armF: HIGH_PLANK.armF,
        legN: { ik: [-48, 24], bend: 1 },
        legF: { ik: [-50, 24], bend: 1 },
        footN: -40,
        footF: -40,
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
        armN: { ik: [12, 221], bend: -1 },
        armF: { ik: [7, 221], bend: -1 },
        legN: { ik: [2, 29], bend: 1 },
        legF: { ik: [-3, 30], bend: 1 },
        footN: -55,
        footF: -55,
      },
    },
    cycle: [
      { pose: 'stand', hold: 0.05 },
      { pose: 'crouch', hold: 0 },
      { pose: 'hop', hold: 0 },
      { pose: 'plank', hold: 0 },
      { pose: 'down', hold: 0 },
      { pose: 'plank', hold: 0 },
      { pose: 'hop', hold: 0 },
      { pose: 'crouch', hold: 0 },
      { pose: 'stand', hold: 0 },
      { pose: 'air', hold: 0.05 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['torso', 'thigh', 'shin', 'upperArm', 'forearm'],
  },
};
