import { block, workout, reps } from './common';

export const gambeDiFuoco = workout({
  id: 'gambe-di-fuoco',
  name: 'Gambe di fuoco',
  description: 'Volume alto e salti per gambe e glutei.',
  categories: ['parte-bassa'],
  level: 'avanzato',
  blocks: [
    block(
      5,
      [
        reps('squat', 20),
        reps('affondi', 16),
        reps('squat-con-salto', 10),
        reps('ponte-su-una-gamba', 12),
        reps('sollevamenti-sui-polpacci', 25),
      ],
      45,
    ),
  ],
});
