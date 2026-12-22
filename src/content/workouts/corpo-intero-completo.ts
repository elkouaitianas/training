import { block, workout, reps, time } from './common';

export const corpoInteroCompleto = workout({
  id: 'corpo-intero-completo',
  name: 'Corpo intero completo',
  description: 'Due circuiti per gambe, parte alta e core.',
  categories: ['full-body'],
  level: 'intermedio',
  blocks: [
    block(3, [
      reps('squat-con-salto', 10),
      reps('flessioni', 12),
      reps('affondi', 12),
      reps('bruco', 6),
      reps('burpee', 8),
      time('barchetta', 30),
    ]),
    block(3, [
      time('scalatore', 40),
      reps('ponte-su-una-gamba', 20),
      time('plank', 40),
      reps('superman', 12),
    ]),
  ],
});
