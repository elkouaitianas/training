import { block, workout, time } from './common';

export const allungamentoCompleto = workout({
  id: 'allungamento-completo',
  name: 'Allungamento completo',
  description: 'Tenute più lunghe per allungare tutto il corpo.',
  categories: ['mobilita'],
  level: 'principiante',
  blocks: [
    block(
      3,
      [
        time('cerchi-con-le-braccia', 45),
        time('gatto-e-mucca', 60),
        time('cane-a-testa-in-giu', 45),
        time('cobra', 45),
        time('affondo-basso', 120),
        time('posizione-del-bambino', 60),
      ],
      20,
    ),
  ],
});
