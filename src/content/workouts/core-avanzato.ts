import { block, workout, reps, time } from './common';

export const coreAvanzato = workout({
  id: 'core-avanzato',
  name: 'Core avanzato',
  description: 'Molte serie e tenute lunghe per il core.',
  categories: ['core'],
  level: 'avanzato',
  blocks: [
    block(5, [
      reps('bicicletta', 20),
      reps('sollevamento-gambe', 15),
      time('barchetta', 40),
      time('plank', 45),
      time('scalatore', 30),
      reps('dead-bug', 16),
    ]),
  ],
});
