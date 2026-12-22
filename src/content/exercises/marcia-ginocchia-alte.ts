import type { Exercise, Pose } from '../../domain/model/types';
import { STANDING } from './poses';
const forward: Pose['armN'] = { fk: [-45, 35] };
const back: Pose['armN'] = { fk: [-120, -60] };
export const marciaGinocchiaAlte: Exercise = {
  id: 'marcia-ginocchia-alte',
  name: 'Marcia a ginocchia alte',
  spokenName: 'Marcia a ginocchia alte',
  description: 'Marcia sul posto senza salti. Aumenta il ritmo del respiro.',
  muscles: ['Flessori dell’anca', 'Quadricipiti', 'Cardio'],
  instructions: [
    'Mettiti in piedi.',
    'Alza il ginocchio destro fino a un’altezza comoda.',
    'Porta avanti il braccio opposto.',
    'Riappoggia il piede prima di sollevare l’altro.',
    'Alterna i lati senza saltare.',
  ],
  commonErrors: ['Busto inclinato indietro.', 'Appoggio pesante.', 'Passi troppo veloci.'],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep: 1,
  measure: 'time',
  harderId: 'skip-alto',
  animation: {
    poses: {
      stand: STANDING,
      right: {
        ...STANDING,
        label: 'Ginocchio destro',
        legN: { ik: [37, 49], bend: 1 },
        armF: forward,
        armN: back,
      },
      left: {
        ...STANDING,
        label: 'Ginocchio sinistro',
        legF: { ik: [34, 49], bend: 1 },
        armN: forward,
        armF: back,
      },
    },
    cycle: [
      { pose: 'stand', hold: 0.1 },
      { pose: 'right', hold: 0.1 },
      { pose: 'stand', hold: 0.1 },
      { pose: 'left', hold: 0.1 },
    ],
    repsPerCycle: 2,
    mat: false,
    focus: ['thigh', 'shin'],
  },
};
