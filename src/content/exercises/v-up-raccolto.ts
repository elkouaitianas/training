import type { Exercise } from '../../domain/model/types';
import { SUPINE_EXTENDED } from './poses';

export const vUpRaccolto: Exercise = {
  id: 'v-up-raccolto',
  name: 'V-up raccolto',
  spokenName: 'Vi àp raccolto',
  description: 'Chiusura del busto verso le ginocchia piegate.',
  muscles: ['Retto addominale', 'Flessori dell’anca'],
  instructions: [
    'Sdraiati sulla schiena con le braccia oltre la testa.',
    'Solleva il busto mentre pieghi le ginocchia verso il petto.',
    'Porta le mani ai lati delle ginocchia.',
    'Torna lentamente a terra.',
    'Evita l’esercizio in caso di mal di schiena o di diastasi addominale.',
  ],
  commonErrors: ['Slancio con le braccia.', 'Schiena inarcata nella discesa.', 'Collo contratto.'],
  level: 'intermedio',
  equipment: 'tappetino',
  secondsPerRep: 3,
  measure: 'reps',
  easierId: 'crunch',
  harderId: 'v-up',
  animation: {
    poses: {
      base: SUPINE_EXTENDED,
      up: {
        ...SUPINE_EXTENDED,
        label: 'Raccogli le ginocchia',
        torso: 103,
        head: 94,
        armN: { fk: [-10, -9] },
        armF: { fk: [-14, -12] },
        legN: { fk: [76, -54] },
        legF: { fk: [80, -50] },
        footN: -8,
        footF: -4,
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
