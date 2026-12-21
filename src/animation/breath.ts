/** Metà ciclo: 4 s inspira, 4 s espira (REQ-RUN-07). */
const HALF_MS = 4000;
const CYCLE_MS = 2 * HALF_MS;

export interface Breath {
  word: 'Inspira' | 'Espira';
  /** 0 = polmoni vuoti, 1 = polmoni pieni. */
  scale: number;
}

/** Stato del respiro guidato al tempo `elapsedMs` dall'inizio del riposo. */
export function breathAt(elapsedMs: number): Breath {
  const t = ((elapsedMs % CYCLE_MS) + CYCLE_MS) % CYCLE_MS;
  return {
    word: t < HALF_MS ? 'Inspira' : 'Espira',
    // Coseno: stessa curva del prototipo (easeInOutSine in salita e in discesa).
    scale: 0.5 - 0.5 * Math.cos((Math.PI * t) / HALF_MS),
  };
}
