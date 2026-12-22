import type { Exercise, Pose } from '../../domain/model/types';
import { HIGH_PLANK } from './poses';
const step: Pose['legN'] = { ik: [-10, 15], bend: 1, arc: 17 };
export const scalatoreAPassi: Exercise = {
  id: 'scalatore-a-passi',
  name: 'Scalatore a passi',
  spokenName: 'Scalatore a passi',
  description: 'Ginocchia alternate verso il petto in plank alto, senza salti.',
  muscles: ['Core', 'Spalle', 'Flessori dell’anca', 'Cardio'],
  instructions: [
    'Parti in plank alto con le mani sotto le spalle.',
    'Porta lentamente il ginocchio destro verso il petto.',
    'Riappoggia il piede dietro prima di muovere l’altro.',
    'Alterna le gambe senza saltare.',
    'Fermati se senti dolore ai polsi o alle spalle.',
  ],
  commonErrors: ['Bacino troppo alto.', 'Schiena inarcata.', 'Mani troppo avanti.'],
  level: 'principiante',
  equipment: 'tappetino',
  secondsPerRep: 2,
  measure: 'time',
  harderId: 'scalatore',
  animation: {
    poses: {
      base: HIGH_PLANK,
      right: { ...HIGH_PLANK, hip: [-11.5, 49], torso: 9, label: 'Ginocchio destro', legN: step },
      left: { ...HIGH_PLANK, hip: [-11.5, 49], torso: 9, label: 'Ginocchio sinistro', legF: step },
    },
    cycle: [
      { pose: 'base', hold: 0.1 },
      { pose: 'right', hold: 0.1 },
      { pose: 'base', hold: 0.1 },
      { pose: 'left', hold: 0.1 },
    ],
    repsPerCycle: 2,
    mat: true,
    focus: ['torso', 'thigh'],
  },
};
