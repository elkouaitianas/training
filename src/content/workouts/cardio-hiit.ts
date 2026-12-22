import { block, workout, reps, time } from './common';

export const cardioHiit = workout({
  id: 'cardio-hiit',
  name: 'Cardio HIIT',
  description: 'Intervalli intensi con salti e burpee.',
  categories: ['cardio'],
  level: 'avanzato',
  blocks: [
    block(
      6,
      [
        reps('burpee', 8),
        time('skip-alto', 30),
        reps('squat-con-salto', 12),
        time('scalatore', 30),
        time('calciata-ai-glutei', 30),
      ],
      40,
    ),
  ],
});
