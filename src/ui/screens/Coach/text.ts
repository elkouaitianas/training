// Le frasi delle schermate del Coach (T-935).
import type { coachIdOf } from './ids';

type CoachId = NonNullable<ReturnType<typeof coachIdOf>>;

/** Come mettersi, detto con il nome e le volte. */
export const PLACE: Record<CoachId, string> = {
  squat: 'Mettiti in piedi davanti al telefono.',
  affondi: 'Mettiti in piedi davanti al telefono, a piedi uniti.',
  flessioni: 'Mettiti in appoggio, di fronte o di profilo al telefono.',
};

export const times = (reps: number): string => `${reps} ${reps === 1 ? 'volta' : 'volte'}`;

export const missing = (left: number): string =>
  left === 1 ? 'Ne manca una.' : `Ne mancano ${left}.`;

export const STILL = 'Resta fermo.';
export const GO = 'Via!';
export const GO_STEP = 'Via! Fai il passo.';
export const BACK_IN = 'Torna nell’inquadratura.';
export const MOVE = {
  left: 'Spostati a sinistra.',
  right: 'Spostati a destra.',
};
export const OUT_SAID = 'Non ti vedo tutto.';
export const SEEN_AGAIN = 'Ti vedo. Riprendi.';
export const OFF = 'Coach spento';
export const FAULT = {
  lost: 'La fotocamera si è chiusa.',
  detector: 'Il rilevamento si è fermato.',
};
