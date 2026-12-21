import { block, workout, time } from './common';

export const risveglioMobilita = workout({
  id: 'risveglio-mobilita',
  name: 'Risveglio mobilità',
  description: 'Movimenti lenti per sciogliere schiena, anche e spalle.',
  categories: ['mobilita'],
  level: 'principiante',
  blocks: [
    block(
      3,
      [
        time('gatto-e-mucca', 45),
        time('cobra', 30),
        time('posizione-del-bambino', 45),
        time('cane-a-testa-in-giu', 30),
        time('affondo-basso', 60),
        time('cerchi-con-le-braccia', 30),
      ],
      15,
    ),
  ],
});
