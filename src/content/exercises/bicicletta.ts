import type { Exercise } from '../../domain/model/types';

export const bicicletta: Exercise = {
  id: 'bicicletta',
  name: 'Bicicletta',
  spokenName: 'Bicicletta',
  description: 'Addominali con le gambe che pedalano in aria. Alterna i lati.',
  muscles: ['Retto addominale', 'Obliqui', 'Flessori dell’anca'],
  instructions: [
    'Sdraiati sulla schiena con le mani dietro la testa.',
    'Solleva le spalle da terra.',
    'Porta il ginocchio destro verso il petto e stendi la gamba sinistra.',
    'Ruota il busto verso il ginocchio piegato e alterna.',
  ],
  commonErrors: [
    'Tirare il collo con le mani.',
    'Gambe troppo basse con la schiena inarcata.',
    'Movimento veloce senza controllo.',
  ],
  level: 'intermedio',
  equipment: 'tappetino',
  secondsPerRep: 2,
  animation: {
    poses: {
      rightIn: {
        label: 'Ginocchio destro',
        hip: [10, 11],
        torso: 156,
        head: 143,
        armN: { fk: [80, 214] },
        armF: { fk: [74, 208] },
        legN: { fk: [112, 6] },
        legF: { fk: [22, 18] },
        footN: 60,
        footF: 30,
      },
      leftIn: {
        label: 'Ginocchio sinistro',
        hip: [10, 11],
        torso: 156,
        head: 143,
        armN: { fk: [80, 214] },
        armF: { fk: [74, 208] },
        legN: { fk: [20, 16] },
        legF: { fk: [108, 2] },
        footN: 28,
        footF: 58,
      },
    },
    cycle: [
      { pose: 'rightIn', hold: 0.08 },
      { pose: 'leftIn', hold: 0.08 },
    ],
    repsPerCycle: 2,
    mat: true,
    focus: ['torso', 'thigh'],
  },
};
