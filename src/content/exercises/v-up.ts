import type { Exercise } from '../../domain/model/types';
import { SUPINE_EXTENDED } from './poses';

export const vUp: Exercise = {
  id: 'v-up',
  name: 'V-up',
  spokenName: 'Vi àp',
  description: 'Chiusura a V con le gambe distese.',
  muscles: ['Retto addominale', 'Flessori dell’anca'],
  instructions: [
    'Sdraiati sulla schiena con le braccia oltre la testa.',
    'Solleva insieme il busto e le gambe distese.',
    'Avvicina le dita delle mani ai piedi senza forzare.',
    'Torna lentamente a terra.',
    'Evita l’esercizio in caso di mal di schiena o di diastasi addominale.',
  ],
  commonErrors: ['Slancio con le braccia.', 'Schiena inarcata nella discesa.', 'Collo contratto.'],
  level: 'avanzato',
  equipment: 'tappetino',
  secondsPerRep: 3,
  measure: 'reps',
  easierId: 'v-up-raccolto',
  animation: {
    poses: {
      base: SUPINE_EXTENDED,
      up: {
        ...SUPINE_EXTENDED,
        label: 'Avvicina le mani ai piedi',
        torso: 115,
        head: 94,
        armN: { fk: [23, 27] },
        armF: { fk: [26, 30] },
        legN: { fk: [71, 71] },
        legF: { fk: [74, 74] },
        footN: 71,
        footF: 74,
      },
    },
    cycle: [
      { pose: 'base', hold: 0.1 },
      { pose: 'up', hold: 0.1 },
    ],
    repsPerCycle: 1,
    mat: true,
    focus: ['torso', 'thigh'],
  },
};
