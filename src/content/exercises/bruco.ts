import type { Exercise } from '../../domain/model/types';
import { STANDING_HANDS_DOWN } from './poses';

export const bruco: Exercise = {
  id: 'bruco',
  name: 'Bruco (inchworm)',
  spokenName: 'Bruco',
  description: 'Cammini con le mani fino al plank e torni indietro. Allunga e rinforza.',
  muscles: ['Core', 'Spalle', 'Femorali', 'Pettorali'],
  instructions: [
    'Parti in piedi.',
    'Piegati in avanti e appoggia le mani a terra. Piega un poco le ginocchia se serve.',
    'Cammina con le mani fino al plank.',
    'Torna indietro con le mani e alzati.',
  ],
  commonErrors: [
    'Bacino che cede nel plank.',
    'Passi delle mani troppo lunghi.',
    'Schiena forzata quando ti pieghi.',
  ],
  level: 'intermedio',
  equipment: 'nessuna',
  secondsPerRep: 5,
  animation: {
    poses: {
      stand: STANDING_HANDS_DOWN,
      fold: {
        label: 'Mani a terra',
        hip: [-10, 85],
        torso: -45,
        head: -60,
        armN: { ik: [46, 4], bend: -1, arc: 9 },
        armF: { ik: [42, 4], bend: -1, arc: 9 },
        legN: { ik: [2, 5], bend: 1 },
        legF: { ik: [-1, 5], bend: 1 },
        footN: 0,
        footF: 0,
      },
      walk: {
        label: 'Cammina con le mani',
        hip: [47.6, 83],
        torso: -37,
        head: -25,
        armN: { ik: [86, 4], bend: -1, arc: 9 },
        armF: { ik: [98, 4], bend: -1, arc: 9 },
        legN: { ik: [4.7, 13.6], bend: 1 },
        legF: { ik: [1.7, 13.6], bend: 1 },
        footN: -35,
        footF: -35,
      },
      plank: {
        label: 'Plank',
        hip: [91.4, 43],
        torso: 16,
        head: 18,
        armN: { ik: [143, 4], bend: -1, arc: 9 },
        armF: { ik: [136, 4], bend: -1, arc: 9 },
        legN: { ik: [11.9, 19.1], bend: 1 },
        legF: { ik: [8.9, 19.1], bend: 1 },
        footN: -70,
        footF: -70,
      },
    },
    // Poche pose: il motore rallenta a ogni posa. Le mani si staccano da terra con `arc`.
    // `moves` fa avanzare una mano alla volta. `ease` in `walk` non ferma il corpo.
    // Il ritorno è l'andata al contrario.
    cycle: [
      { pose: 'stand', hold: 0.05 },
      { pose: 'fold', hold: 0, ease: 'in', moves: { armN: [0, 0.4], armF: [0.4, 1] } },
      { pose: 'walk', hold: 0, ease: 'out', moves: { armN: [0, 0.6], armF: [0.6, 1] } },
      { pose: 'plank', hold: 0.15, ease: 'in', moves: { armF: [0, 0.4], armN: [0.4, 1] } },
      { pose: 'walk', hold: 0, ease: 'out', moves: { armF: [0, 0.6], armN: [0.6, 1] } },
      { pose: 'fold', hold: 0 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['torso', 'upperArm', 'forearm'],
  },
};
