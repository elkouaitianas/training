import type { Exercise } from '../../domain/model/types';

export const flessioniSulleGinocchia: Exercise = {
  id: 'flessioni-sulle-ginocchia',
  name: 'Flessioni sulle ginocchia',
  spokenName: 'Flessioni sulle ginocchia',
  description: 'Flessioni con le ginocchia a terra. Sono più facili delle flessioni complete.',
  muscles: ['Pettorali', 'Tricipiti', 'Deltoidi anteriori', 'Core'],
  instructions: [
    'Appoggia le ginocchia sul tappetino.',
    'Metti le mani un poco più avanti delle spalle.',
    'Tieni il corpo in linea dalla testa alle ginocchia.',
    'Scendi con il petto e risali.',
  ],
  commonErrors: [
    'Fianchi piegati, con i glutei in alto.',
    'Bacino che cede.',
    'Testa che cade in avanti.',
  ],
  level: 'principiante',
  equipment: 'tappetino',
  secondsPerRep: 2.5,
  harderId: 'flessioni-lente-in-discesa',
  animation: {
    poses: {
      up: {
        label: 'Braccia distese',
        hip: [-7.4, 28.9],
        torso: 31.4,
        head: 34,
        armN: { ik: [43, 0], bend: -1 },
        armF: { ik: [40, 0], bend: -1 },
        legN: { fk: [211.4, 158] },
        legF: { fk: [211.4, 154] },
        footN: 110,
        footF: 110,
      },
      down: {
        label: 'Petto vicino a terra',
        hip: [-1.5, 12.4],
        torso: 8.4,
        head: 12,
        armN: { ik: [43, 0], bend: -1 },
        armF: { ik: [40, 0], bend: -1 },
        legN: { fk: [188.4, 158] },
        legF: { fk: [188.4, 154] },
        footN: 110,
        footF: 110,
      },
    },
    cycle: [
      { pose: 'up', hold: 0.18 },
      { pose: 'down', hold: 0.08 },
    ],
    repsPerCycle: 1,
    mat: true,
    focus: ['torso', 'upperArm', 'forearm'],
  },
};
