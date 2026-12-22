import { workout, reps, time } from './common';

export const cardioBase = workout({
  id: 'cardio-base',
  name: 'Cardio rapido',
  description: 'Intervalli per alzare il battito.',
  categories: ['cardio'],
  rounds: 4,
  restBetweenRoundsSec: 35,
  // Colonne: principiante, intermedio, avanzato. Un passo solo vale per i tre livelli.
  steps: [
    [time('marcia-ginocchia-alte', 35), time('skip-alto', 40), time('skip-alto', 40)],
    [reps('squat', 10), reps('squat', 12), reps('squat-con-salto', 10)],
    [
      time('calciata-ai-glutei', 30),
      time('calciata-ai-glutei', 35),
      time('calciata-ai-glutei', 40),
    ],
    [time('scalatore-a-passi', 30), time('scalatore', 35), time('scalatore', 40)],
  ],
});
