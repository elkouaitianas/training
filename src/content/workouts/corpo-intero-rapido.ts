import { block, workout, reps, time } from './common';

export const corpoInteroRapido = workout({
  id: 'corpo-intero-rapido',
  name: 'Corpo intero rapido',
  description: 'Un circuito breve per allenare tutto il corpo.',
  categories: ['full-body'],
  level: 'principiante',
  blocks: [
    block(4, [
      reps('squat', 12),
      reps('flessioni-sulle-ginocchia', 8),
      reps('ponte-glutei', 12),
      time('scalatore', 30),
      time('plank', 20),
    ]),
  ],
});
