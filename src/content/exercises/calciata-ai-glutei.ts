import type { Exercise } from '../../domain/model/types';
import { STANDING } from './poses';

export const calciataAiGlutei: Exercise = {
  id: 'calciata-ai-glutei',
  name: 'Calciata ai glutei',
  spokenName: 'Calciata ai glutei',
  description: 'Corsa sul posto con i talloni verso i glutei. Alza il battito.',
  muscles: ['Femorali', 'Polpacci', 'Cardio'],
  instructions: [
    'Corri sul posto.',
    'Porta un tallone verso il gluteo.',
    'Tieni le cosce quasi verticali.',
    'Alterna le gambe con ritmo costante.',
  ],
  commonErrors: ['Ginocchia che vanno in avanti.', 'Busto piegato.', 'Atterraggio pesante.'],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep: 0.6,
  animation: {
    poses: {
      heelN: {
        ...STANDING,
        label: 'Tallone destro',
        hip: [0, 89],
        torso: 85,
        armN: { fk: [-115, -40] },
        armF: { fk: [-65, 10] },
        legN: { ik: [-29, 68], bend: 1 },
        legF: { ik: [-1, 5], bend: 1 },
        footN: -125,
      },
      heelF: {
        ...STANDING,
        label: 'Tallone sinistro',
        hip: [0, 89],
        torso: 85,
        armN: { fk: [-65, 10] },
        armF: { fk: [-115, -40] },
        legN: { ik: [2, 5], bend: 1 },
        legF: { ik: [-31, 68], bend: 1 },
        footF: -125,
      },
      switch: {
        ...STANDING,
        label: 'Cambio appoggio',
        hip: [0, 89],
        torso: 85,
        armN: { fk: [-90, -15] },
        armF: { fk: [-90, -15] },
      },
    },
    cycle: [
      { pose: 'heelN', hold: 0 },
      { pose: 'switch', hold: 0 },
      { pose: 'heelF', hold: 0 },
      { pose: 'switch', hold: 0 },
    ],
    repsPerCycle: 2,
    mat: false,
    focus: ['thigh', 'shin'],
  },
};
