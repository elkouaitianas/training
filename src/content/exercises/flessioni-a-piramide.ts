import type { Exercise } from '../../domain/model/types';

export const flessioniAPiramide: Exercise = {
  id: 'flessioni-a-piramide',
  name: 'Flessioni a piramide (pike)',
  spokenName: 'Flessioni a piramide',
  description: 'Flessioni con i fianchi in alto, a forma di piramide. Allenano le spalle.',
  muscles: ['Deltoidi', 'Tricipiti', 'Trapezio', 'Core'],
  instructions: [
    'Parti con mani e piedi a terra e i fianchi in alto.',
    'Piega i gomiti e porta la testa verso il pavimento, davanti alle mani.',
    'Spingi e torna con le braccia distese.',
    'Variante facilitata: riduci l’ampiezza della discesa.',
  ],
  commonErrors: ['Fianchi che scendono.', 'Gomiti troppo aperti.', 'Testa che urta il pavimento.'],
  level: 'intermedio',
  equipment: 'nessuna',
  secondsPerRep: 3,
  animation: {
    poses: {
      up: {
        label: 'Fianchi in alto',
        hip: [-4, 84],
        torso: -33,
        head: -50,
        armN: { ik: [52, 1], bend: -1 },
        armF: { ik: [49, 1], bend: -1 },
        legN: { ik: [-51, 13], bend: 1 },
        legF: { ik: [-53, 13], bend: 1 },
        footN: -55,
        footF: -55,
      },
      down: {
        label: 'Testa verso terra',
        hip: [5, 76],
        torso: -47,
        head: -40,
        armN: { ik: [52, 1], bend: -1 },
        armF: { ik: [49, 1], bend: -1 },
        legN: { ik: [-51, 13], bend: 1 },
        legF: { ik: [-53, 13], bend: 1 },
        footN: -55,
        footF: -55,
      },
    },
    cycle: [
      { pose: 'up', hold: 0.15 },
      { pose: 'down', hold: 0.1 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['upperArm', 'forearm'],
  },
};
