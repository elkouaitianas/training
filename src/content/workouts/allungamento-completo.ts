import { workout, time } from './common';

export const allungamentoCompleto = workout({
  id: 'allungamento-completo',
  name: 'Mobilità e allungamento',
  description: 'Tenute più lunghe per allungare tutto il corpo.',
  categories: ['mobilita'],
  rounds: 3,
  restBetweenRoundsSec: 20,
  // Colonne: principiante, intermedio, avanzato. Un passo solo vale per i tre livelli.
  steps: [
    time('cerchi-con-le-braccia', 45),
    [time('affondo-basso', 80), time('affondo-basso', 80), time('guerriero-iii', 60)],
    [time('mezza-spaccata', 60), time('mezza-spaccata', 60), time('mezza-spaccata', 80)],
    time('gatto-e-mucca', 60),
    time('cane-a-testa-in-giu', 45),
    time('cobra', 45),
    time('posizione-del-bambino', 60),
  ],
});
