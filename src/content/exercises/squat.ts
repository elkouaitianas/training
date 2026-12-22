import type { Exercise } from '../../domain/model/types';
import { STANDING } from './poses';

export const squat: Exercise = {
  id: 'squat',
  name: 'Squat',
  spokenName: 'Scuòt',
  description: 'Piegamento sulle gambe a corpo libero. Allena cosce e glutei.',
  muscles: ['Quadricipiti', 'Glutei', 'Femorali', 'Core'],
  instructions: [
    'Metti i piedi alla larghezza delle spalle, con le punte un poco aperte.',
    'Spingi i fianchi indietro e scendi come per sederti.',
    'Porta le cosce parallele al pavimento.',
    'Risali spingendo sui talloni.',
  ],
  commonErrors: [
    'Talloni che si sollevano.',
    'Ginocchia che cedono verso l’interno.',
    'Schiena curva.',
  ],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep: 2.5,
  harderId: 'squat-del-gambero',
  animation: {
    poses: {
      up: STANDING,
      down: {
        ...STANDING,
        label: 'Cosce parallele',
        hip: [-25, 51],
        torso: 50,
        head: 70,
        armN: { fk: [8, 6] },
        armF: { fk: [4, 2] },
      },
    },
    cycle: [
      { pose: 'up', hold: 0.15 },
      { pose: 'down', hold: 0.12 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['thigh', 'shin'],
  },
};
