import { workout, reps, time } from './common';

export const gambeDiFuoco = workout({
  id: 'gambe-di-fuoco',
  name: 'Gambe forti e stabili',
  description: 'Volume alto per gambe e glutei.',
  categories: ['parte-bassa'],
  rounds: 5,
  restBetweenRoundsSec: 45,
  // Colonne: principiante, intermedio, avanzato. Un passo solo vale per i tre livelli.
  steps: [
    [reps('squat', 14), reps('squat', 14), reps('squat-del-gambero', 8)],
    [reps('affondi', 12), reps('affondi', 14), reps('affondi-saltati', 14)],
    [
      reps('sollevamenti-sui-polpacci', 18),
      reps('polpacci-su-una-gamba', 14),
      reps('polpacci-su-una-gamba', 16),
    ],
    [reps('bird-dog', 10), reps('stacco-su-una-gamba', 10), reps('stacco-su-una-gamba', 12)],
    [reps('ponte-glutei', 12), reps('ponte-su-una-gamba', 12), reps('ponte-su-una-gamba', 12)],
    time('mezza-spaccata', 40),
  ],
});
