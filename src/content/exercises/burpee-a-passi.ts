import type { Exercise, Pose } from '../../domain/model/types';
import { STANDING_HANDS_DOWN, HIGH_PLANK } from './poses';
import { burpee } from './burpee';
const crouch: Pose = {
  ...burpee.animation.poses.crouch!,
  legN: STANDING_HANDS_DOWN.legN,
  legF: STANDING_HANDS_DOWN.legF,
};
const lift: Pose['legN'] = { ik: [-42, 27], bend: 1 };
const step: Pose = {
  ...HIGH_PLANK,
  hip: [-11, 49],
  torso: 9,
  label: 'Un piede indietro',
  legF: crouch.legF,
  footF: 0,
};
export const burpeeAPassi: Exercise = {
  id: 'burpee-a-passi',
  name: 'Burpee a passi',
  spokenName: 'Bèrpi a passi',
  description:
    'Passaggio dalla posizione in piedi al plank alto e ritorno, senza flessione né salto.',
  muscles: ['Quadricipiti', 'Glutei', 'Spalle', 'Core', 'Cardio'],
  instructions: [
    'Parti in piedi.',
    'Piegati sulle gambe.',
    'Appoggia le mani a terra.',
    'Porta indietro un piede alla volta fino al plank alto.',
    'Riporta avanti un piede alla volta.',
    'Alzati senza saltare.',
    'Fermati se senti dolore ai polsi.',
  ],
  commonErrors: ['Bacino che cede.', 'Schiena curva.', 'Piedi spostati insieme.'],
  level: 'intermedio',
  equipment: 'nessuna',
  secondsPerRep: 6,
  measure: 'reps',
  harderId: 'burpee',
  animation: {
    poses: {
      stand: STANDING_HANDS_DOWN,
      crouch,
      liftN: { ...step, legN: lift, footN: -35 },
      step,
      liftF: { ...step, legF: lift, footF: -35 },
      plank: HIGH_PLANK,
    },
    cycle: [
      { pose: 'stand', hold: 0.05 },
      { pose: 'crouch', hold: 0.05 },
      { pose: 'liftN', hold: 0.05 },
      { pose: 'step', hold: 0.05 },
      { pose: 'liftF', hold: 0.05 },
      { pose: 'plank', hold: 0.05 },
      { pose: 'liftF', hold: 0.05 },
      { pose: 'step', hold: 0.05 },
      { pose: 'liftN', hold: 0.05 },
      { pose: 'crouch', hold: 0.05 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['thigh', 'upperArm'],
  },
};
