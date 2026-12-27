// Via quando sei pronto (T-929): posa iniziale giusta e persona ferma. Senza DOM.
import type { AutoId } from './auto';
import { angle, type Frame, type Point, type Size } from './pose';

export type ReadyId = AutoId | 'flessioni';

export const STILL_FOR_MS = 1000;
/** Oscillazione ammessa (10°-90° percentile), in busti. */
const STILL = 0.1;
/** Un buco più lungo di così: da fermo si ricomincia. */
const GAP_MS = 500;
/** Bacino sopra le caviglie, in busti: squat a piedi uniti, affondi anche a gambe divaricate. */
const UPRIGHT = { squat: 1.35, affondi: 1.15 };
/** Flessioni: braccia tese. */
const ARMS = 150;
/** Ponte: caviglie e spalle alla stessa altezza, ginocchio ben sopra il bacino (in busti). */
const FLAT = 0.15;
const KNEE_UP = 0.2;

export const STILL_TEXT = 'Resta fermo.';

interface Spot {
  x: number;
  y: number;
}

/**
 * Che cosa manca alla posa, e le parti che devono stare ferme: spalle, bacino e caviglie (nelle
 * flessioni i polsi), sinistra e destra in pixel. `torso` è la lunghezza del busto.
 */
function pose(id: ReadyId, frame: NonNullable<Frame>, size: Size) {
  const mid = (i: number): Spot => ({
    x: ((frame[i]!.x + frame[i + 1]!.x) / 2) * size.w,
    y: ((frame[i]!.y + frame[i + 1]!.y) / 2) * size.h,
  });
  const [shoulder, hip, knee, ankle] = [mid(11), mid(23), mid(25), mid(27)];
  const torso = Math.hypot(shoulder.x - hip.x, shoulder.y - hip.y) || 1;
  const parts = [11, 23, id === 'flessioni' ? 15 : 27].map((i) =>
    [frame[i]!, frame[i + 1]!].map((p) => [p.x * size.w, p.y * size.h] as const),
  );
  let missing = '';
  if (id === 'flessioni') {
    // Il braccio che si vede meglio.
    const score = (side: number) =>
      [11, 13, 15].reduce((sum, i) => sum + frame[i + side]!.v, 0 as number);
    const side = score(0) >= score(1) ? 0 : 1;
    const [a, b, c] = [11, 13, 15].map((i) => frame[i + side]!) as [Point, Point, Point];
    if (angle(a, b, c, size) < ARMS) missing = 'Stendi le braccia.';
  } else if (id === 'ponte') {
    const flat = Math.abs(ankle.y - shoulder.y) < FLAT * torso;
    if (!flat || hip.y - knee.y < KNEE_UP * torso) {
      missing = 'Sdraiati sulla schiena, con le ginocchia piegate.';
    }
  } else {
    const floor = Math.max(frame[27]!.y, frame[28]!.y) * size.h;
    const upright =
      hip.y - shoulder.y > Math.abs(hip.x - shoulder.x) && floor - hip.y >= UPRIGHT[id] * torso;
    if (!upright) {
      missing =
        id === 'affondi' ? 'Stai in piedi, a piedi uniti.' : 'Stai in piedi, con le gambe distese.';
    }
  }
  return { missing, parts, torso };
}

/** Valore al percentile `q` (0…1). */
const at = (values: number[], q: number) =>
  [...values].sort((a, b) => a - b)[Math.floor(q * values.length)]!;

export interface Ready {
  ok: boolean;
  /** Che cosa manca, da scrivere sullo schermo; vuoto se si può partire. */
  missing: string;
}

/**
 * Si parte quando la posa è giusta e la persona è ferma da un secondo. La persona deve essere
 * già inquadrata: lo controlla chi chiama.
 */
export function createReady(id: ReadyId) {
  let window: { t: number; parts: (readonly (readonly [number, number])[])[]; torso: number }[] =
    [];
  return (t: number, frame: Frame, size: Size): Ready => {
    const found = frame && pose(id, frame, size);
    if (!found || found.missing) {
      window = [];
      return { ok: false, missing: found ? found.missing : 'Non ti vedo' };
    }
    if (window.length && t - window.at(-1)!.t > GAP_MS) window = [];
    window.push({ t, parts: found.parts, torso: found.torso });
    // Resta un solo fotogramma più vecchio di un secondo: la finestra lo copre tutto.
    while (window.length > 1 && window[1]!.t <= t - STILL_FOR_MS) window.shift();
    const limit =
      STILL *
      at(
        window.map((w) => w.torso),
        0.5,
      );
    const spread = (values: number[]) => at(values, 0.9) - at(values, 0.1);
    // Di ogni parte basta un lato fermo: di tre quarti il lato coperto salta da solo, chi si
    // muove invece li sposta tutti e due.
    const still =
      t - window[0]!.t >= STILL_FOR_MS &&
      found.parts.every((_, part) =>
        [0, 1].some((side) =>
          [0, 1].every((axis) => spread(window.map((w) => w.parts[part]![side]![axis]!)) <= limit),
        ),
      );
    return { ok: still, missing: still ? '' : STILL_TEXT };
  };
}
