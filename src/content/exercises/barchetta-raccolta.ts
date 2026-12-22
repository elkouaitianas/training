import type { Exercise, Pose } from '../../domain/model/types';
import { barchetta } from './barchetta';
const tuck: Pick<Pose, 'legN' | 'legF' | 'footN' | 'footF'> = {
  legN: { fk: [90, 0] },
  legF: { fk: [95, 0] },
  footN: 0,
  footF: 0,
};
export const barchettaRaccolta: Exercise = {
  id: 'barchetta-raccolta',
  name: 'Barchetta raccolta',
  spokenName: 'Barchetta raccolta',
  description: 'Tenuta addominale con le ginocchia piegate e le gambe sollevate.',
  muscles: ['Retto addominale', 'Core', 'Flessori dell’anca'],
  instructions: [
    'Sdraiati sulla schiena.',
    'Premi la zona lombare contro il tappetino.',
    'Alza le ginocchia fino a portare le tibie parallele al suolo.',
    'Allunga le braccia accanto alle orecchie.',
    'Solleva la testa e le spalle.',
    'Respira durante la tenuta.',
    'Fermati se senti dolore al collo o alla schiena.',
  ],
  commonErrors: ['Zona lombare sollevata.', 'Mento sul petto.', 'Fiato trattenuto.'],
  level: 'principiante',
  equipment: 'tappetino',
  secondsPerRep: 4,
  measure: 'time',
  harderId: 'barchetta',
  animation: {
    poses: {
      exhale: { ...barchetta.animation.poses.exhale!, ...tuck },
      inhale: { ...barchetta.animation.poses.inhale!, ...tuck },
    },
    cycle: [
      { pose: 'exhale', hold: 0.1 },
      { pose: 'inhale', hold: 0.1 },
    ],
    repsPerCycle: 1,
    mat: true,
    focus: ['torso', 'thigh'],
  },
};
