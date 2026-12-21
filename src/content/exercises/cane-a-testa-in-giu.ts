import type { Exercise } from '../../domain/model/types';

export const caneATestaInGiu: Exercise = {
  id: 'cane-a-testa-in-giu',
  name: 'Cane a testa in giù',
  spokenName: 'Cane a testa in giù',
  description: 'Posizione a V rovesciata con mani e piedi a terra. Allunga gambe e spalle.',
  muscles: ['Femorali', 'Polpacci', 'Spalle', 'Schiena'],
  instructions: [
    'Parti a quattro zampe.',
    'Solleva i fianchi e stendi le gambe.',
    'Spingi il petto verso le cosce.',
    'Tieni le ginocchia un poco piegate se serve.',
  ],
  commonErrors: ['Schiena curva.', 'Peso tutto sulle mani.', 'Fiato trattenuto.'],
  level: 'principiante',
  equipment: 'tappetino',
  secondsPerRep: 5,
  animation: {
    poses: {
      exhale: {
        label: 'Fianchi in alto',
        hip: [0, 76],
        torso: -35,
        head: -35,
        armN: { ik: [83, 5], bend: 1 },
        armF: { ik: [82, 5], bend: 1 },
        legN: { ik: [-52, 9], bend: 1 },
        legF: { ik: [-54, 9], bend: 1 },
        footN: -15,
        footF: -15,
      },
      inhale: {
        label: 'Inspira',
        hip: [-2, 74.8],
        torso: -33.5,
        head: -33.5,
        armN: { ik: [83, 5], bend: 1 },
        armF: { ik: [82, 5], bend: 1 },
        legN: { ik: [-52, 9], bend: 1 },
        legF: { ik: [-54, 9], bend: 1 },
        footN: -15,
        footF: -15,
      },
    },
    cycle: [
      { pose: 'exhale', hold: 0.15 },
      { pose: 'inhale', hold: 0.15 },
    ],
    repsPerCycle: 1,
    mat: true,
    focus: ['torso', 'thigh'],
  },
};
