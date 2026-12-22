import { workout, reps, time } from './common';

export const coreAvanzato = workout({
  id: 'core-avanzato',
  name: 'Core e controllo',
  description: 'Molte serie e tenute lunghe per il core.',
  categories: ['core'],
  rounds: 5,
  restBetweenRoundsSec: 40,
  // Colonne: principiante, intermedio, avanzato. Un passo solo vale per i tre livelli.
  steps: [
    [reps('crunch', 14), reps('v-up-raccolto', 10), reps('v-up', 10)],
    reps('dead-bug', 12),
    [time('barchetta-raccolta', 30), time('barchetta', 35), time('barchetta', 35)],
    [reps('bird-dog', 10), reps('bicicletta', 20), reps('bicicletta', 22)],
    [time('plank', 30), reps('plank-tocco-spalle', 16), reps('plank-tocco-spalle', 16)],
    [reps('ponte-glutei', 12), reps('sollevamento-gambe', 12), reps('sollevamento-gambe', 12)],
    [time('scalatore-a-passi', 25), time('scalatore', 30), time('scalatore', 35)],
  ],
});
