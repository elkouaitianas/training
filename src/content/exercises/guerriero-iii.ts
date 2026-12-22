import type { Exercise, Pose } from '../../domain/model/types';
import { STANDING } from './poses';

const stand: Pose = {
  ...STANDING,
  hip: [0, 90.8],
  legN: { fk: [-86, -94] },
  legF: { fk: [-86, -94] },
};
const balance: Pose = {
  ...stand,
  label: 'Piede destro a terra',
  torso: 4,
  head: 0,
  armN: { fk: [2, 2] },
  armF: { fk: [7, 7] },
  legF: { fk: [-176, -176] },
  footF: -90,
};

export const guerrieroIii: Exercise = {
  id: 'guerriero-iii',
  name: 'Guerriero III',
  spokenName: 'Guerriero tre',
  description:
    'Equilibrio su una gamba con busto e gamba sollevata in linea. Un lato ogni dieci secondi.',
  muscles: ['Glutei', 'Core', 'Muscoli posteriori della coscia'],
  instructions: [
    'Parti in piedi.',
    'Sposta il peso sul piede destro.',
    'Mantieni il ginocchio destro leggermente piegato.',
    'Inclina il busto in avanti mentre sollevi la gamba sinistra dietro di te.',
    'Allunga le braccia in avanti.',
    'Tieni il bacino orizzontale.',
    'Respira per circa sei secondi.',
    'Torna in piedi prima di cambiare lato.',
    'Chiedi prima consiglio al medico in gravidanza o in caso di pressione alta o mal di schiena.',
  ],
  commonErrors: ['Gamba più alta del bacino.', 'Ginocchio bloccato.', 'Schiena inarcata.'],
  level: 'avanzato',
  equipment: 'nessuna',
  secondsPerRep: 10,
  measure: 'time',
  animation: {
    poses: {
      stand,
      balance,
      left: {
        ...balance,
        label: 'Piede sinistro a terra',
        legF: stand.legF,
        legN: balance.legF,
        footN: -90,
        footF: 0,
      },
    },
    cycle: [
      { pose: 'balance', hold: 0.6 },
      { pose: 'balance', hold: 0.1 },
      { pose: 'balance', hold: 0.1 },
      { pose: 'stand', hold: 0.2 },
      { pose: 'left', hold: 0.6 },
      { pose: 'left', hold: 0.1 },
      { pose: 'left', hold: 0.1 },
      { pose: 'stand', hold: 0.2 },
    ],
    repsPerCycle: 2,
    mat: false,
    focus: ['thigh', 'torso'],
  },
};
