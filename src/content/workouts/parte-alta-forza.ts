import { block, workout, reps, time } from './common';

export const parteAltaForza = workout({
  id: 'parte-alta-forza',
  name: 'Parte alta forza',
  description: 'Più serie per la forza di petto, spalle e schiena.',
  categories: ['parte-alta'],
  level: 'intermedio',
  blocks: [
    block(
      6,
      [
        reps('flessioni', 12),
        reps('flessioni-a-piramide', 8),
        reps('superman', 15),
        reps('bruco', 6),
        time('plank', 40),
      ],
      45,
    ),
  ],
});
