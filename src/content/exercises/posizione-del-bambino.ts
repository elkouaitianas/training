import type { Exercise } from '../../domain/model/types';

export const posizioneDelBambino: Exercise = {
  id: 'posizione-del-bambino',
  name: 'Posizione del bambino',
  spokenName: 'Posizione del bambino',
  description: 'Posizione di riposo seduto sui talloni con il busto in avanti. Allunga la schiena.',
  muscles: ['Zona lombare', 'Spalle', 'Glutei'],
  instructions: [
    'Inginocchiati e siediti sui talloni.',
    'Porta il busto in avanti fino alle cosce.',
    'Stendi le braccia sul pavimento.',
    'Appoggia la fronte e respira piano.',
  ],
  commonErrors: ['Glutei lontani dai talloni per forza.', 'Spalle contratte.', 'Fiato corto.'],
  level: 'principiante',
  equipment: 'tappetino',
  secondsPerRep: 5,
  animation: {
    poses: {
      exhale: {
        label: 'Espira',
        hip: [-28.1, 28],
        torso: -9,
        head: -30,
        armN: { ik: [79.4, 6], bend: -1 },
        armF: { ik: [77.6, 6], bend: -1 },
        legN: { fk: [-30, 180] },
        legF: { fk: [-30, 180] },
        footN: 180,
        footF: 180,
      },
      inhale: {
        label: 'Inspira',
        hip: [-28.1, 28],
        torso: -5,
        head: -36,
        armN: { ik: [79.4, 6], bend: -1 },
        armF: { ik: [77.6, 6], bend: -1 },
        legN: { fk: [-30, 180] },
        legF: { fk: [-30, 180] },
        footN: 180,
        footF: 180,
      },
    },
    cycle: [
      { pose: 'exhale', hold: 0.15 },
      { pose: 'inhale', hold: 0.15 },
    ],
    repsPerCycle: 1,
    mat: true,
    focus: ['torso'],
  },
};
