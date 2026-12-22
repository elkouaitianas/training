import { workout, reps, time } from './common';

export const bracciaESpalleBase = workout({
  id: 'braccia-e-spalle-base',
  name: 'Braccia e spalle',
  description: 'Spinte e tenute per braccia, spalle e schiena.',
  categories: ['parte-alta'],
  rounds: 4,
  restBetweenRoundsSec: 40,
  // Colonne: principiante, intermedio, avanzato. Un passo solo vale per i tre livelli.
  steps: [
    time('cerchi-con-le-braccia', 30),
    [reps('flessioni-sulle-ginocchia', 8), reps('flessioni', 8), reps('flessioni-in-avanti', 6)],
    [reps('superman', 10), time('nuoto-da-proni', 30), time('nuoto-da-proni', 35)],
    [time('plank', 25), reps('plank-tocco-spalle', 12), reps('plank-tocco-spalle', 14)],
    time('posizione-del-bambino', 25),
  ],
});
