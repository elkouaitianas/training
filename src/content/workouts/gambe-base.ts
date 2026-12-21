import { block, workout, reps } from './common';

export const gambeBase = workout({
  id: 'gambe-base',
  name: 'Gambe base',
  description: 'Movimenti di base per gambe e glutei.',
  categories: ['parte-bassa'],
  level: 'principiante',
  blocks: [
    block(4, [
      reps('squat', 15),
      reps('affondi', 12),
      reps('ponte-glutei', 15),
      reps('sollevamenti-sui-polpacci', 20),
    ]),
  ],
});
