import type { Exercise } from '../../domain/model/types';
import { SUPINE_KNEES_BENT } from './poses';

export const ponteSuUnaGamba: Exercise = {
  id: 'ponte-su-una-gamba',
  name: 'Ponte su una gamba',
  spokenName: 'Ponte su una gamba',
  description: 'Ponte glutei con una sola gamba in appoggio. Alterna i lati.',
  muscles: ['Glutei', 'Femorali', 'Core'],
  instructions: [
    'Sdraiati sulla schiena con i piedi a terra.',
    'Appoggia il piede destro e stendi la gamba sinistra mentre sollevi il bacino.',
    'Scendi e appoggia i due piedi.',
    'Cambia gamba a ogni ripetizione.',
  ],
  commonErrors: [
    'Bacino che ruota da un lato.',
    'Schiena troppo inarcata.',
    'Spinta con il collo.',
  ],
  level: 'intermedio',
  equipment: 'tappetino',
  secondsPerRep: 3,
  easierId: 'camminata-dei-talloni',
  animation: {
    poses: {
      down: SUPINE_KNEES_BENT,
      rightUp: {
        ...SUPINE_KNEES_BENT,
        label: 'Appoggio sul destro',
        hip: [6.9, 27.8],
        torso: 200,
        legF: { ik: [70, 86], bend: 1 },
        footF: 130,
      },
      leftUp: {
        ...SUPINE_KNEES_BENT,
        label: 'Appoggio sul sinistro',
        hip: [6.9, 27.8],
        torso: 200,
        legN: { ik: [70, 86], bend: 1 },
        footN: 130,
      },
    },
    cycle: [
      { pose: 'down', hold: 0.05 },
      { pose: 'rightUp', hold: 0.2 },
      { pose: 'down', hold: 0.05 },
      { pose: 'leftUp', hold: 0.2 },
    ],
    repsPerCycle: 2,
    mat: true,
    focus: ['torso', 'thigh'],
  },
};
