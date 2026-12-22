import { workout, time } from './common';

export const risveglioMobilita = workout({
  id: 'risveglio-mobilita',
  name: 'Risveglio in movimento',
  description: 'Movimenti lenti per sciogliere schiena, anche e spalle.',
  categories: ['mobilita'],
  rounds: 3,
  restBetweenRoundsSec: 15,
  // Colonne: principiante, intermedio, avanzato. Un passo solo vale per i tre livelli.
  steps: [
    time('cerchi-con-le-braccia', 30),
    time('gatto-e-mucca', 40),
    [time('cobra', 25), time('cobra', 30), time('cobra', 35)],
    [
      time('posizione-del-bambino', 45),
      time('posizione-del-bambino', 40),
      time('posizione-del-bambino', 35),
    ],
    time('cane-a-testa-in-giu', 30),
    time('affondo-basso', 60),
  ],
});
