// Uscita dall'inquadratura (T-929). Senza DOM.
import type { Frame } from './pose';

/** Quanto deve durare l'uscita. */
const OUT_MS = 200;
const EDGE = 0.02;

/** Vero se spalle o bacino sono oltre i lati, o non c'è nessuno, per 200 ms. */
export function createExit(ms = OUT_MS) {
  let since: number | null = null;
  return (t: number, frame: Frame): boolean => {
    const out =
      !frame || [11, 12, 23, 24].some((i) => frame[i]!.x < EDGE || frame[i]!.x > 1 - EDGE);
    if (!out) since = null;
    else since ??= t;
    return since !== null && t - since >= ms;
  };
}
