import { block, workout, reps, time } from './common';

export const bracciaESpalleBase = workout({
  id: 'braccia-e-spalle-base',
  name: 'Braccia e spalle base',
  description: 'Spinte e tenute per braccia, spalle e schiena.',
  categories: ['parte-alta'],
  level: 'principiante',
  blocks: [
    block(5, [
      reps('flessioni-sulle-ginocchia', 10),
      reps('superman', 12),
      reps('flessioni-a-piramide', 6),
      time('plank', 30),
    ]),
  ],
});
