import { workout, reps, time } from './common';

export const coreBreve = workout({
  id: 'core-breve',
  name: 'Addome in azione',
  description: 'Un circuito per addome e stabilità.',
  categories: ['core'],
  rounds: 4,
  restBetweenRoundsSec: 30,
  // Colonne: principiante, intermedio, avanzato. Un passo solo vale per i tre livelli.
  steps: [
    [reps('crunch', 12), reps('v-up-raccolto', 10), reps('v-up', 10)],
    [reps('dead-bug', 10), reps('dead-bug', 12), reps('dead-bug', 12)],
    [time('plank', 25), reps('plank-tocco-spalle', 12), reps('plank-tocco-spalle', 14)],
    [time('barchetta-raccolta', 20), time('barchetta', 25), time('barchetta', 30)],
    reps('bird-dog', 8),
  ],
});
