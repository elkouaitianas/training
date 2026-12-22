import { block, workout, reps, time } from './common';

export const cardioBase = workout({
  id: 'cardio-base',
  name: 'Cardio base',
  description: 'Intervalli semplici per alzare il battito.',
  categories: ['cardio'],
  level: 'principiante',
  blocks: [
    block(5, [
      time('skip-alto', 30),
      time('calciata-ai-glutei', 30),
      reps('squat', 12),
      time('scalatore', 20),
    ]),
  ],
});
