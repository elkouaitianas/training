import type { Exercise } from '../../domain/model/types';
import { SUPINE_KNEES_BENT } from './poses';

export const crunch: Exercise = {
  id: 'crunch',
  name: 'Crunch',
  spokenName: 'Crànch',
  description: 'Sollevi le spalle da terra contraendo l’addome.',
  muscles: ['Retto addominale', 'Core'],
  instructions: [
    'Sdraiati sulla schiena con le ginocchia piegate.',
    'Metti le mani dietro la testa.',
    'Solleva le spalle di poco, con la zona lombare a terra.',
    'Scendi piano.',
  ],
  commonErrors: ['Tirare il collo con le mani.', 'Sollevare tutta la schiena.', 'Slancio.'],
  level: 'principiante',
  equipment: 'tappetino',
  secondsPerRep: 2,
  harderId: 'v-up-raccolto',
  animation: {
    poses: {
      down: {
        ...SUPINE_KNEES_BENT,
        label: 'Spalle a terra',
        armN: { fk: [100, 232] },
        armF: { fk: [96, 228] },
      },
      up: {
        ...SUPINE_KNEES_BENT,
        label: 'Spalle su',
        torso: 150,
        head: 138,
        armN: { fk: [70, 202] },
        armF: { fk: [66, 198] },
      },
    },
    cycle: [
      { pose: 'down', hold: 0.12 },
      { pose: 'up', hold: 0.2 },
    ],
    repsPerCycle: 1,
    mat: true,
    focus: ['torso'],
  },
};
