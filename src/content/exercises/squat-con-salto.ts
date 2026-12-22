import type { Exercise } from '../../domain/model/types';
import { STANDING } from './poses';

export const squatConSalto: Exercise = {
  id: 'squat-con-salto',
  name: 'Squat con salto',
  spokenName: 'Scuòt con salto',
  description: 'Squat seguito da un salto. Allena la forza esplosiva delle gambe.',
  muscles: ['Quadricipiti', 'Glutei', 'Polpacci', 'Core'],
  instructions: [
    'Scendi in squat con le braccia indietro.',
    'Spingi forte sui piedi e salta.',
    'Atterra piano sull’avampiede, con le ginocchia piegate.',
    'Variante facilitata: esegui lo squat senza salto.',
  ],
  commonErrors: [
    'Atterraggio rigido sulle gambe tese.',
    'Ginocchia che cedono verso l’interno.',
    'Busto che crolla in avanti.',
  ],
  level: 'avanzato',
  equipment: 'nessuna',
  secondsPerRep: 3,
  easierId: 'squat-del-gambero',
  animation: {
    poses: {
      down: {
        ...STANDING,
        label: 'Carica',
        hip: [-25, 53],
        torso: 48,
        head: 66,
        armN: { fk: [-140, -130] },
        armF: { fk: [-146, -136] },
      },
      stand: { ...STANDING, label: 'Spinta', armN: { fk: [-40, -10] }, armF: { fk: [-46, -16] } },
      air: {
        ...STANDING,
        label: 'Salto',
        hip: [-1, 115],
        armN: { fk: [68, 78] },
        armF: { fk: [60, 70] },
        legN: { ik: [2, 30], bend: 1 },
        legF: { ik: [-4, 31], bend: 1 },
        footN: -55,
        footF: -55,
      },
      land: {
        ...STANDING,
        label: 'Atterra piano',
        hip: [-12, 78],
        torso: 70,
        head: 80,
        armN: { fk: [-60, -30] },
        armF: { fk: [-66, -36] },
      },
    },
    cycle: [
      { pose: 'down', hold: 0.1 },
      { pose: 'stand', hold: 0 },
      { pose: 'air', hold: 0.1 },
      { pose: 'land', hold: 0 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['thigh', 'shin'],
  },
};
