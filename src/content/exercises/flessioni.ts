import type { Exercise } from '../../domain/model/types';
import { HIGH_PLANK, PUSH_UP_DOWN } from './poses';

export const flessioni: Exercise = {
  id: 'flessioni',
  name: 'Flessioni',
  spokenName: 'Flessioni',
  description: 'Piegamenti sulle braccia con il corpo in linea. Allenano petto e braccia.',
  muscles: ['Pettorali', 'Tricipiti', 'Deltoidi anteriori', 'Core'],
  instructions: [
    'Metti le mani sotto le spalle.',
    'Tieni il corpo in linea dalla testa ai talloni.',
    'Scendi piegando i gomiti a circa 45° dal busto.',
    'Spingi fino a distendere le braccia.',
  ],
  commonErrors: ['Bacino che cede verso il basso.', 'Gomiti aperti a 90°.', 'Movimento parziale.'],
  level: 'intermedio',
  equipment: 'nessuna',
  secondsPerRep: 2.5,
  easierId: 'flessioni-lente-in-discesa',
  harderId: 'flessioni-in-avanti',
  animation: {
    poses: {
      up: HIGH_PLANK,
      down: PUSH_UP_DOWN,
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
