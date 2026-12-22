import { workout, reps, time } from './common';

export const parteAltaForza = workout({
  id: 'parte-alta-forza',
  name: 'Petto, spalle e schiena',
  description: 'Più serie per la forza di petto, spalle e schiena.',
  categories: ['parte-alta'],
  rounds: 5,
  restBetweenRoundsSec: 45,
  // Colonne: principiante, intermedio, avanzato. Un passo solo vale per i tre livelli.
  steps: [
    [reps('flessioni-lente-in-discesa', 4), reps('flessioni', 12), reps('flessioni-in-avanti', 10)],
    [reps('superman', 12), time('nuoto-da-proni', 35), time('nuoto-da-proni', 40)],
    [
      time('cane-a-testa-in-giu', 30),
      reps('flessioni-a-piramide', 10),
      reps('flessioni-a-piramide', 10),
    ],
    [reps('bird-dog', 12), reps('bird-dog', 10), reps('bird-dog', 10)],
    [time('plank', 30), reps('plank-tocco-spalle', 14), reps('plank-tocco-spalle', 16)],
    [reps('ponte-glutei', 12), time('plank-inverso', 30), time('plank-inverso', 35)],
  ],
});
