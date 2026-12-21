import { block, workout, reps, time } from './common';

export const coreBreve = workout({
  id: 'core-breve',
  name: 'Core breve',
  description: 'Un circuito per addome e stabilità.',
  categories: ['core'],
  level: 'principiante',
  blocks: [
    block(4, [
      reps('crunch', 15),
      reps('sollevamento-gambe', 12),
      reps('dead-bug', 12),
      time('plank', 30),
      time('barchetta', 20),
    ]),
  ],
});
