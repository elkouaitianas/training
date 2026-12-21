/** Orologio monotono in millisecondi (REQ-RUN-14, architettura §7). */
export interface Clock {
  now(): number;
}

/** Orologio di produzione: `performance.now()`, letto solo alla chiamata. */
export const systemClock: Clock = {
  now: () => performance.now(),
};

/** Orologio finto per i test: avanza solo quando richiesto. */
export function createFakeClock(
  start = 0,
): Clock & { advance(ms: number): void; set(ms: number): void } {
  let current = start;
  return {
    now: () => current,
    advance(ms: number) {
      if (!(ms >= 0)) {
        throw new Error('Orologio monotono: advance non accetta valori negativi');
      }
      current += ms;
    },
    set(ms: number) {
      if (!Number.isFinite(ms) || ms < current) {
        throw new Error('Orologio monotono: set non può andare indietro');
      }
      current = ms;
    },
  };
}
