import { workout, reps, time } from './common';

export const corpoInteroRapido = workout({
  id: 'corpo-intero-rapido',
  name: 'Corpo intero rapido',
  description: 'Un circuito breve per allenare tutto il corpo.',
  categories: ['full-body'],
  rounds: 4,
  restBetweenRoundsSec: 30,
  // Colonne: principiante, intermedio, avanzato. Un passo solo vale per i tre livelli.
  steps: [
    [reps('squat', 10), reps('squat', 12), reps('squat-del-gambero', 8)],
    [reps('flessioni-sulle-ginocchia', 8), reps('flessioni', 8), reps('flessioni-in-avanti', 8)],
    [reps('ponte-glutei', 10), reps('camminata-dei-talloni', 4), reps('camminata-dei-talloni', 4)],
    [time('scalatore-a-passi', 25), time('scalatore', 30), time('scalatore', 35)],
    [time('plank', 20), reps('plank-tocco-spalle', 10), reps('plank-tocco-spalle', 12)],
  ],
});
