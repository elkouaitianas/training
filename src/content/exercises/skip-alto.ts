import type { Exercise } from '../../domain/model/types';
import { STANDING } from './poses';

export const skipAlto: Exercise = {
  id: 'skip-alto',
  name: 'Skip alto',
  spokenName: 'Skip alto',
  description: 'Corsa sul posto con le ginocchia alte. Alza il battito.',
  muscles: ['Flessori dell’anca', 'Quadricipiti', 'Polpacci', 'Cardio'],
  instructions: [
    'Corri sul posto.',
    'Porta ogni ginocchio all’altezza dei fianchi.',
    'Muovi le braccia insieme alle gambe.',
    'Appoggia l’avampiede in modo leggero.',
  ],
  commonErrors: [
    'Ginocchia troppo basse.',
    'Busto inclinato indietro.',
    'Atterraggio pesante sui talloni.',
  ],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep: 0.6,
  easierId: 'marcia-ginocchia-alte',
  animation: {
    poses: {
      kneeN: {
        ...STANDING,
        label: 'Ginocchio destro',
        hip: [0, 90],
        torso: 87,
        armN: { fk: [-125, -65] },
        armF: { fk: [-50, 30] },
        legN: { ik: [30, 50], bend: 1 },
        legF: { ik: [-1, 5], bend: 1 },
        footN: -20,
      },
      kneeF: {
        ...STANDING,
        label: 'Ginocchio sinistro',
        hip: [0, 90],
        torso: 87,
        armN: { fk: [-50, 30] },
        armF: { fk: [-125, -65] },
        legN: { ik: [2, 5], bend: 1 },
        legF: { ik: [28, 50], bend: 1 },
        footF: -20,
      },
      switch: {
        ...STANDING,
        label: 'Cambio appoggio',
        hip: [0, 90],
        torso: 87,
        armN: { fk: [-88, -25] },
        armF: { fk: [-88, -25] },
      },
    },
    cycle: [
      { pose: 'kneeN', hold: 0 },
      { pose: 'switch', hold: 0 },
      { pose: 'kneeF', hold: 0 },
      { pose: 'switch', hold: 0 },
    ],
    repsPerCycle: 2,
    mat: false,
    focus: ['thigh', 'shin'],
  },
};
