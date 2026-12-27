// Uscita dall'inquadratura (T-929). Senza DOM.
import type { Frame } from './pose';

/** Quanto deve durare l'uscita. */
const OUT_MS = 200;
const EDGE = 0.02;
/** Spalle e bacino. */
const CHECKED = [11, 12, 23, 24];

/** Un lato dell'immagine, non specchiata. */
export type Side = 'left' | 'right';

/** Da che lato dell'immagine escono spalle o bacino; `null` = nessuno, o non c'è nessuno. */
export function sideOf(frame: Frame): Side | null {
  if (!frame) return null;
  const xs = CHECKED.map((i) => frame[i]!.x);
  if (xs.some((x) => x < EDGE)) return 'left';
  return xs.some((x) => x > 1 - EDGE) ? 'right' : null;
}

/** Vero se spalle o bacino sono oltre i lati, o non c'è nessuno, per 200 ms. */
export function createExit(ms = OUT_MS) {
  let since: number | null = null;
  return (t: number, frame: Frame): boolean => {
    const out = !frame || sideOf(frame) !== null;
    if (!out) since = null;
    else since ??= t;
    return since !== null && t - since >= ms;
  };
}
