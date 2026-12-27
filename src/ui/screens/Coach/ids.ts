// Quali allenamenti ed esercizi conosce il Coach (T-935, D-093, D-095). Sta nel pacchetto
// iniziale: non importa nulla del conteggio.
import type { Workout } from '../../../domain/model/types';

/** Solo questi, a livello intermedio. */
const WORKOUTS: readonly string[] = ['gambe-base', 'circuito-classico'];

/**
 * Id dell'app → id del conteggio. Gli affondi provati nella pagina di prova sono quelli sul
 * posto e quelli alternati. Un id che non è qui non è mai contato.
 */
export const COUNTED = {
  squat: 'squat',
  flessioni: 'flessioni',
  affondi: 'affondi',
  'affondi-sul-posto': 'affondi',
} as const;

export const coachIdOf = (id: string): (typeof COUNTED)[keyof typeof COUNTED] | undefined =>
  Object.hasOwn(COUNTED, id) ? COUNTED[id as keyof typeof COUNTED] : undefined;

export const coachOffered = (workout: Workout): boolean =>
  WORKOUTS.includes(workout.id) && workout.level === 'intermedio';

export const COUNTED_IDS: readonly string[] = Object.keys(COUNTED);
