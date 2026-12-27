import { workout, reps } from './common';

export const circuitoClassico = workout({
  id: 'circuito-classico',
  name: 'Circuito classico',
  description: 'Squat, flessioni, schiena e addome.',
  categories: ['full-body'],
  rounds: 5,
  // Superman e crunch restano a ogni livello (D-095).
  keepsExercises: true,
  // Colonne: principiante, intermedio, avanzato. Un passo solo vale per i tre livelli.
  restBetweenRoundsSec: [45, 45, 30],
  steps: [
    [reps('squat', 12), reps('squat', 15), reps('squat', 20)],
    [reps('flessioni-sulle-ginocchia', 8), reps('flessioni', 10), reps('flessioni', 15)],
    [reps('superman', 8), reps('superman', 10), reps('superman', 15)],
    [reps('crunch', 12), reps('crunch', 15), reps('bicicletta', 20)],
  ],
});
