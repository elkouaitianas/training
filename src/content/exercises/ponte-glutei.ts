import type { Exercise } from '../../domain/model/types';
import { SUPINE_KNEES_BENT } from './poses';

export const ponteGlutei: Exercise = {
  id: 'ponte-glutei',
  name: 'Ponte glutei',
  spokenName: 'Ponte glutei',
  description: 'Da supino sollevi il bacino. Allena glutei e femorali.',
  muscles: ['Glutei', 'Femorali', 'Zona lombare'],
  instructions: [
    'Sdraiati sulla schiena con le ginocchia piegate e i piedi a terra.',
    'Spingi sui talloni e solleva il bacino.',
    'Forma una linea dalle spalle alle ginocchia.',
    'Scendi piano.',
  ],
  commonErrors: ['Schiena troppo inarcata.', 'Ginocchia che si aprono.', 'Spinta con il collo.'],
  level: 'principiante',
  equipment: 'tappetino',
  secondsPerRep: 2.5,
  harderId: 'camminata-dei-talloni',
  animation: {
    poses: {
      down: SUPINE_KNEES_BENT,
      up: { ...SUPINE_KNEES_BENT, label: 'Bacino in alto', hip: [6.9, 27.8], torso: 200 },
    },
    cycle: [
      { pose: 'down', hold: 0.12 },
      { pose: 'up', hold: 0.25 },
    ],
    repsPerCycle: 1,
    mat: true,
    focus: ['torso', 'thigh'],
  },
};
