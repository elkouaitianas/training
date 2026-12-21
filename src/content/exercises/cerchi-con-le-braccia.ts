import type { Exercise } from '../../domain/model/types';
import { STANDING } from './squat';

export const cerchiConLeBraccia: Exercise = {
  id: 'cerchi-con-le-braccia',
  name: 'Cerchi con le braccia',
  spokenName: 'Cerchi con le braccia',
  description: 'Grandi cerchi con le braccia tese. Scalda le spalle.',
  muscles: ['Deltoidi', 'Cuffia dei rotatori', 'Trapezio'],
  instructions: [
    'Parti in piedi, con le braccia lungo i fianchi.',
    'Porta le braccia tese avanti e in alto.',
    'Continua indietro e in basso per chiudere il cerchio.',
    'Muovi le braccia piano.',
  ],
  commonErrors: [
    'Spalle sollevate verso le orecchie.',
    'Schiena che si inarca.',
    'Movimento a scatti.',
  ],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep: 2,
  animation: {
    poses: {
      giu: {
        ...STANDING,
        label: 'Braccia in basso',
        armN: { ik: [-1.1, 85.3], bend: -1 },
        armF: { ik: [-5.1, 85.4], bend: -1 },
      },
      'basso-avanti': {
        ...STANDING,
        label: 'Avanti in basso',
        armN: { ik: [39.6, 102.1], bend: -1 },
        armF: { ik: [36.6, 99.4], bend: -1 },
      },
      avanti: {
        ...STANDING,
        label: 'Braccia avanti',
        armN: { ik: [56.4, 142.8], bend: -1 },
        armF: { ik: [56.3, 138.8], bend: -1 },
      },
      'alto-avanti': {
        ...STANDING,
        label: 'Avanti in alto',
        armN: { ik: [39.6, 183.5], bend: -1 },
        armF: { ik: [42.3, 180.5], bend: -1 },
      },
      su: {
        ...STANDING,
        label: 'Braccia in alto',
        armN: { ik: [-1.1, 200.3], bend: -1 },
        armF: { ik: [2.9, 200.2], bend: -1 },
      },
      'alto-dietro': {
        ...STANDING,
        label: 'Indietro in alto',
        armN: { ik: [-41.8, 183.5], bend: -1 },
        armF: { ik: [-38.8, 186.2], bend: -1 },
      },
      dietro: {
        ...STANDING,
        label: 'Braccia indietro',
        armN: { ik: [-58.6, 142.8], bend: -1 },
        armF: { ik: [-58.5, 146.8], bend: -1 },
      },
      'basso-dietro': {
        ...STANDING,
        label: 'Indietro in basso',
        armN: { ik: [-41.8, 102.1], bend: -1 },
        armF: { ik: [-44.5, 105.1], bend: -1 },
      },
    },
    cycle: [
      { pose: 'giu', hold: 0 },
      { pose: 'basso-avanti', hold: 0 },
      { pose: 'avanti', hold: 0 },
      { pose: 'alto-avanti', hold: 0 },
      { pose: 'su', hold: 0 },
      { pose: 'alto-dietro', hold: 0 },
      { pose: 'dietro', hold: 0 },
      { pose: 'basso-dietro', hold: 0 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['upperArm', 'forearm'],
  },
};
