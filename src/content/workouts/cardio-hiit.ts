import { workout, reps, time } from './common';

export const cardioHiit = workout({
  id: 'cardio-hiit',
  name: 'Cardio a intervalli',
  description: 'Intervalli intensi.',
  categories: ['cardio'],
  rounds: 5,
  restBetweenRoundsSec: 45,
  restBetweenStepsSec: 10,
  // Colonne: principiante, intermedio, avanzato. Un passo solo vale per i tre livelli.
  steps: [
    [time('skip-alto', 40), time('skip-alto', 40), time('skip-alto', 45)],
    [reps('squat', 12), reps('squat', 14), reps('squat-con-salto', 10)],
    [
      time('calciata-ai-glutei', 35),
      time('calciata-ai-glutei', 40),
      time('calciata-ai-glutei', 40),
    ],
    [reps('affondi-sul-posto', 8), reps('burpee-a-passi', 6), reps('burpee', 8)],
    [time('scalatore-a-passi', 35), time('scalatore', 40), time('scalatore', 45)],
    [time('plank', 30), reps('plank-tocco-spalle', 16), reps('plank-tocco-spalle', 16)],
  ],
});
