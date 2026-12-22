import { workout, reps } from './common';

export const gambeBase = workout({
  id: 'gambe-base',
  name: 'Gambe e glutei',
  description: 'Movimenti per gambe e glutei.',
  categories: ['parte-bassa'],
  rounds: 4,
  restBetweenRoundsSec: 35,
  // Colonne: principiante, intermedio, avanzato. Un passo solo vale per i tre livelli.
  steps: [
    [reps('squat', 12), reps('squat', 12), reps('squat-del-gambero', 8)],
    [reps('affondi-sul-posto', 8), reps('affondi-sul-posto', 10), reps('affondi-saltati', 12)],
    [
      reps('sollevamenti-sui-polpacci', 18),
      reps('polpacci-su-una-gamba', 12),
      reps('polpacci-su-una-gamba', 14),
    ],
    [reps('ponte-glutei', 10), reps('camminata-dei-talloni', 4), reps('camminata-dei-talloni', 4)],
  ],
});
