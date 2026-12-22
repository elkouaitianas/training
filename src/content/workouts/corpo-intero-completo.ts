import { workout, reps, time } from './common';

export const corpoInteroCompleto = workout({
  id: 'corpo-intero-completo',
  name: 'Corpo intero completo',
  description: 'Un circuito per gambe, parte alta e core.',
  categories: ['full-body'],
  rounds: 4,
  restBetweenRoundsSec: 45,
  // Colonne: principiante, intermedio, avanzato. Un passo solo vale per i tre livelli.
  steps: [
    [reps('affondi-sul-posto', 10), reps('affondi-sul-posto', 12), reps('affondi-saltati', 12)],
    [time('marcia-ginocchia-alte', 40), reps('bruco', 7), reps('bruco', 8)],
    [reps('squat', 12), reps('squat', 14), reps('squat-con-salto', 10)],
    [reps('flessioni-lente-in-discesa', 4), reps('flessioni', 12), reps('flessioni-in-avanti', 10)],
    [reps('bird-dog', 10), reps('bird-dog', 10), reps('bird-dog', 12)],
    [reps('ponte-glutei', 14), reps('ponte-su-una-gamba', 12), reps('ponte-su-una-gamba', 14)],
    [time('barchetta-raccolta', 25), time('barchetta', 30), time('barchetta', 35)],
    [time('scalatore-a-passi', 30), time('scalatore', 35), time('scalatore', 40)],
  ],
});
