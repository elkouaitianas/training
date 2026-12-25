// Vista automatica (T-927): segnali che non dipendono da come è girata la persona. Senza DOM.
// Il telefono è a terra e quasi dritto: le altezze nell'immagine sono altezze vere.
import { createCounter } from './count';
import {
  framing,
  FRAMING_OK,
  plausible,
  type Exercise,
  type Frame,
  type Measure,
  type Size,
} from './pose';

export type AutoId = 'squat' | 'affondi' | 'ponte';

/** Perché un movimento non è contato. */
export type Reject = 'mani a terra' | 'piedi spostati' | 'troppo lungo' | 'seduto';

/** Spalle e bacino sotto questa frazione dell'altezza in piedi: in basso. */
export const DOWN_HIP = 0.72; // come il ginocchio a circa 105°; a mezza corsa resta 0,8
export const DOWN_SHOULDER = 0.83; // chi si piega in avanti abbassa le spalle ma non il bacino
const UP = 0.9; // tornato in piedi: margine per chi non si raddrizza del tutto
/**
 * Due indizi che la discesa non è solo distanza (allontanandosi tutto rimpicciolisce insieme):
 * le gambe calano rispetto al busto, oppure le spalle scendono più di quanto il busto si
 * accorcia. Ne basta uno: di lato con il busto molto inclinato il primo non si vede.
 */
const DOWN_LEGS = 0.92;
const DOWN_TORSO = 0.85;
/** In piedi le gambe sono circa 1,7 volte il busto; piegati scendono sotto 1,4. */
const STANDING_LEGS = 1.35;
const STILL_MS = 700; // fermo: abbastanza per non prendere il riferimento in movimento
const RESTILL_MS = 2500; // fermo a lungo con un'altezza diversa: si è spostato
const STILL = 0.04; // oscillazione ammessa da fermo, in altezze di spalle
const MIN_REP_MS = 600; // più veloce è un salto del modello
const MAX_REP_MS = 10_000; // più lenta è una sosta: ci si è seduti o fermati
const HANDS_LOW = 0.05; // polsi quasi all’altezza delle caviglie: si sta prendendo qualcosa
const SAT = 0.2; // bacino quasi a terra: nello squat profondo resta sopra 0,3
const FEET = 0.12; // spostamento ammesso di un piede, in altezze di spalle
/** Ponte: bacino rispetto al ginocchio, ×100. A terra circa 15, in alto circa 70. */
export const BRIDGE = { lo: 35, hi: 55 };
/** Soglie della discesa di squat e affondi, ×100, per i risultati. */
export const RISE = { lo: 100 * DOWN_HIP, hi: 100 * UP };
/** Ponte visto troppo dalla testa o dai piedi: il corpo è corto rispetto al ginocchio. */
const BRIDGE_LENGTH = 1.4;

interface Spot {
  x: number;
  y: number;
}
export interface Body {
  shoulder: Spot;
  hip: Spot;
  knee: Spot;
  /** La caviglia più bassa: il pavimento. */
  floor: number;
  ankles: Spot[];
  wrists: Spot[];
}

/** Basta un lato per parte: nell'affondo il lato migliore di una gamba non è quello del busto. */
const PARTS = [
  [27, 'i piedi'],
  [25, 'le ginocchia'],
  [11, 'le spalle'],
  [23, 'il bacino'],
] as const;
export const missingPart = (frame: NonNullable<Frame>): string | undefined =>
  PARTS.find(([i]) =>
    [frame[i]!, frame[i + 1]!].every((p) => p.v < 0.5 || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1),
  )?.[1];

/** Che cosa dire prima di partire, in vista automatica. */
export function autoFraming(frame: Frame, exercise: Exercise, size: Size): string {
  if (!frame) return framing(frame, exercise, size);
  const missing = missingPart(frame);
  if (missing) return `Allontanati: non vedo ${missing}.`;
  if (!plausible(frame, size)) return 'Resta fermo, ti sto cercando.';
  const ys = [11, 12, 27, 28].map((i) => frame[i]!.y);
  const xs = [11, 12, 27, 28].map((i) => frame[i]!.x);
  const extent = Math.max(Math.max(...ys) - Math.min(...ys), Math.max(...xs) - Math.min(...xs));
  return extent < 0.2 ? 'Avvicinati.' : FRAMING_OK;
}

/** I punti in pixel, con la media dei due lati visibili: lo scambio destra/sinistra non conta. */
export function body(frame: NonNullable<Frame>, size: Size): Body | null {
  const seen = (i: number): Spot[] =>
    [frame[i]!, frame[i + 1]!]
      .filter((p) => p.v >= 0.5)
      .map((p) => ({ x: p.x * size.w, y: p.y * size.h }));
  const mean = (list: Spot[]): Spot => ({
    x: list.reduce((s, p) => s + p.x, 0) / list.length,
    y: list.reduce((s, p) => s + p.y, 0) / list.length,
  });
  const [shoulders, wrists, hips, knees, ankles] = [11, 15, 23, 25, 27].map(seen) as [
    Spot[],
    Spot[],
    Spot[],
    Spot[],
    Spot[],
  ];
  if (!shoulders.length || !hips.length || !knees.length || !ankles.length) return null;
  return {
    shoulder: mean(shoulders),
    hip: mean(hips),
    knee: mean(knees),
    floor: Math.max(...ankles.map((p) => p.y)),
    ankles,
    wrists,
  };
}

/** Come è girata la persona, dalle spalle rispetto al busto. */
export function facing(frame: NonNullable<Frame>, size: Size): 'fronte' | 'diagonale' | 'lato' {
  const [l, r, a, b] = [11, 12, 23, 24].map((i) => frame[i]!);
  const width = Math.abs(l!.x - r!.x) * size.w;
  const torso =
    Math.hypot((l!.x + r!.x - a!.x - b!.x) * size.w, (l!.y + r!.y - a!.y - b!.y) * size.h) / 2;
  if (width > 0.6 * torso) return 'fronte';
  return width < 0.3 * torso ? 'lato' : 'diagonale';
}

/** Un piede è rimasto dove era: chi cammina li sposta tutti e due. */
const footStill = (from: Spot[], to: Spot[], limit: number): boolean =>
  from.some((a) => to.some((b) => Math.hypot(a.x - b.x, a.y - b.y) <= limit));

export interface Reading extends Pick<Measure, 'visible' | 'angle' | 'skip' | 'missing'> {
  counted: boolean;
}

export interface Auto {
  readonly count: number;
  /** Pronto a partire: squat e affondi hanno il riferimento in piedi. */
  readonly ready: boolean;
  readonly rejected: Partial<Record<Reject, number>>;
  /** `counting` falso prima del via: si prende solo il riferimento. */
  push(t: number, frame: Frame, size: Size, counting?: boolean): Reading;
}

/** Fotogramma utilizzabile, o il motivo per cui non lo è. */
function read(frame: Frame, size: Size): Body | Pick<Reading, 'skip' | 'missing'> {
  if (!frame) return { skip: 'nessuno' };
  const missing = missingPart(frame);
  if (missing) return { skip: 'punti', missing };
  if (!plausible(frame, size)) return { skip: 'scheletro' };
  return body(frame, size) ?? { skip: 'punti' };
}

/** Mediana degli ultimi 3 corpi, misura per misura. */
function smooth() {
  let last: number[][] = [];
  return (values: number[]): number[] => {
    last = [...last, values].slice(-3);
    return values.map((_, i) => {
      const s = last.map((v) => v[i]!).sort((a, b) => a - b);
      return (s[Math.floor((s.length - 1) / 2)]! + s[Math.ceil((s.length - 1) / 2)]!) / 2;
    });
  };
}

const handsLow = (b: Body | null, floor: number, height: number): boolean =>
  !!b && b.wrists.some((w) => floor - w.y < HANDS_LOW * height);

/** Squat e affondi: discesa di spalle e bacino rispetto alla posizione in piedi. */
function createRise(): Auto {
  const filter = smooth();
  /** La posizione in piedi: pavimento, altezze, gambe su busto e piedi. */
  let ref: {
    floor: number;
    shoulder: number;
    hip: number;
    legs: number;
    torso: number;
    x: number;
    ankles: Spot[];
  } | null = null;
  let still: { t: number; shoulder: number; hip: number; ankles: Spot[] } | null = null;
  /** Ultimo istante in piedi e cosa è successo da allora; `null` = non ancora visto in piedi. */
  let upAt: number | null = null;
  let down = false;
  let flag: Reject | null = null;
  let lastSeen = -Infinity;
  let count = 0;
  const rejected: Auto['rejected'] = {};
  return {
    get count() {
      return count;
    },
    get ready() {
      return !!ref;
    },
    rejected,
    push(t, frame, size, counting = true) {
      const none = { visible: false, angle: null, counted: false };
      const b = read(frame, size);
      if (!('floor' in b)) {
        // Di spalle il corpo chinato sembra assurdo: le mani a terra si guardano lo stesso.
        if (
          b.skip === 'scheletro' &&
          ref &&
          handsLow(body(frame!, size), ref.floor, ref.shoulder)
        ) {
          flag ??= 'mani a terra';
        }
        return { ...none, ...b };
      }
      // Dopo un buco non si sa che cosa è successo: si riparte da in piedi.
      if (t - lastSeen > 1000) [still, down, flag, upAt] = [null, false, null, null];
      lastSeen = t;
      // Mediana di ogni punto prima delle differenze: un salto di un fotogramma sparisce.
      const [shoulderY, hipY, floor, torso, x] = filter([
        b.shoulder.y,
        b.hip.y,
        b.floor,
        Math.hypot(b.shoulder.x - b.hip.x, b.shoulder.y - b.hip.y),
        b.hip.x,
      ]) as [number, number, number, number, number];
      const [shoulder, hip] = [floor - shoulderY, floor - hipY];
      const legs = hip / Math.max(1, shoulder - hip);

      // Riferimento: solo da fermo, con le gambe distese.
      const moved =
        !still ||
        Math.abs(shoulder - still.shoulder) > STILL * still.shoulder ||
        Math.abs(hip - still.hip) > STILL * still.shoulder ||
        !footStill(still.ankles, b.ankles, FEET * still.shoulder);
      if (moved) still = { t, shoulder, hip, ankles: b.ankles };
      else if (legs >= STANDING_LEGS && t - still!.t >= STILL_MS) {
        const near = !ref || Math.abs(shoulder / ref.shoulder - 1) < 1 - UP;
        if (near || t - still!.t >= RESTILL_MS) {
          // Riferimento nuovo (si è spostato): la discesa vista prima non vale più.
          if (!near) [down, flag] = [false, null];
          ref = { floor, shoulder, hip, legs, torso, x, ankles: b.ankles };
        }
      }
      if (!ref) return { visible: true, angle: null, skip: 'postura', counted: false };

      // In fondo il modello a volte sbaglia le caviglie: il pavimento è quello visto in piedi.
      const s = (ref.floor - shoulderY) / ref.shoulder;
      const h = (ref.floor - hipY) / ref.hip;
      const bent = (ref.floor - hipY) / Math.max(1, hipY - shoulderY);
      const reading = { visible: true, angle: 100 * h, counted: false };
      if (s >= UP && h >= UP) {
        let counted = false;
        if (down && counting && upAt !== null && t - upAt >= MIN_REP_MS) {
          if (t - upAt > MAX_REP_MS) flag ??= 'troppo lungo';
          // Al ritorno, quando si vede bene. Chi cammina sposta il bacino e tutti e due i
          // piedi: uno solo dei due indizi può essere un errore del modello.
          const limit = FEET * ref.shoulder;
          if (Math.abs(x - ref.x) > limit && !footStill(ref.ankles, b.ankles, limit)) {
            flag ??= 'piedi spostati';
          }
          if (flag) rejected[flag] = (rejected[flag] ?? 0) + 1;
          else {
            count++;
            counted = true;
          }
        }
        [down, flag, upAt] = [false, null, t];
        return { ...reading, counted };
      }
      if (h < SAT) flag ??= 'seduto';
      if (handsLow(b, ref.floor, ref.shoulder)) flag ??= 'mani a terra';
      const apart = bent <= DOWN_LEGS * ref.legs || s <= (DOWN_TORSO * torso) / ref.torso;
      const low = h <= DOWN_HIP && s <= DOWN_SHOULDER && apart;
      if (low) down = true;
      return reading;
    },
  };
}

/** Ponte: altezza del bacino rispetto al ginocchio, tra spalle e caviglie a terra. */
function createBridge(): Auto {
  const counter = createCounter('basso', BRIDGE);
  const filter = smooth();
  let count = 0;
  let restAnkles: Spot[] | null = null;
  let ready = false;
  const rejected: Auto['rejected'] = {};
  return {
    get count() {
      return count;
    },
    get ready() {
      return ready;
    },
    rejected,
    push(t, frame, size, counting = true) {
      const none = { visible: false, angle: null, counted: false };
      const found = read(frame, size);
      // Dalla testa o dai piedi il corpo accorciato sembra assurdo: prima si guarda la vista.
      const odd = 'skip' in found && found.skip === 'scheletro';
      const b = odd ? body(frame!, size) : found;
      if (!b || !('floor' in b)) return { ...none, ...found };
      const floor = (b.floor + b.shoulder.y) / 2;
      const [knee, hip, shoulder, length] = filter([
        floor - b.knee.y,
        floor - b.hip.y,
        floor - b.shoulder.y,
        Math.abs(b.shoulder.x - b.ankles[0]!.x),
      ]) as [number, number, number, number];
      const skip = (why: 'postura' | 'vista') => ({
        visible: true,
        angle: null,
        skip: why,
        counted: false,
      });
      // Sdraiati: spalle basse e ginocchia alzate.
      if (knee <= 0 || shoulder > 0.35 * knee) return skip('postura');
      if (length < BRIDGE_LENGTH * knee) return skip('vista');
      if (odd) return { ...none, skip: 'scheletro' };
      ready = true;
      const angle = (100 * hip) / knee;
      let counted = counting && counter.push(t, angle);
      if (angle < BRIDGE.lo) restAnkles ??= b.ankles;
      if (counted) {
        if (restAnkles && !footStill(restAnkles, b.ankles, FEET * 2 * knee)) {
          rejected['piedi spostati'] = (rejected['piedi spostati'] ?? 0) + 1;
          counted = false;
        } else count++;
        restAnkles = b.ankles;
      }
      return { visible: true, angle, counted };
    },
  };
}

export const createAuto = (id: AutoId): Auto => (id === 'ponte' ? createBridge() : createRise());

/**
 * Flessioni: come è girata la persona in appoggio. `mezzo*` = posizione intermedia, con la
 * vista più vicina; `null` = non è in appoggio.
 */
export function support(
  frame: Frame,
  size: Size,
): 'fronte' | 'lato' | 'mezzo-fronte' | 'mezzo-lato' | null {
  if (!frame) return null;
  const points = (i: number) => [frame[i]!, frame[i + 1]!].filter((p) => p.v >= 0.5);
  const [shoulders, wrists] = [points(11), points(15)];
  if (!shoulders.length || !wrists.length) return null;
  const y = (list: { y: number }[]) => list.reduce((s, p) => s + p.y, 0) / list.length;
  const [sy, wy, hy] = [y(shoulders), y(wrists), y([frame[23]!, frame[24]!])];
  // In appoggio le mani sono ben sotto il bacino; in piedi sono alla sua altezza.
  if (wy <= sy || wy - hy < 0.5 * (wy - sy)) return null;
  const [l, r, a, b] = [11, 12, 23, 24].map((i) => frame[i]!);
  const width = Math.hypot((l!.x - r!.x) * size.w, (l!.y - r!.y) * size.h);
  const dx = ((l!.x + r!.x - a!.x - b!.x) / 2) * size.w;
  const dy = ((l!.y + r!.y - a!.y - b!.y) / 2) * size.h;
  const torso = Math.hypot(dx, dy);
  if (width > torso) return 'fronte';
  if (width < 0.45 * torso && Math.abs(dy) <= Math.abs(dx)) return 'lato';
  return width > 0.7 * torso ? 'mezzo-fronte' : 'mezzo-lato';
}

/** Secondi in posizione intermedia prima di scegliere la vista più vicina. */
export const TURN_MS = 10_000;

/**
 * La vista da usare per le flessioni, da quella vista in questo fotogramma. `null` = posizione
 * intermedia: si chiede di girarsi. Allo scadere si prende la più vicina e non si cambia più;
 * il tempo non riparte, così chi oscilla tra due viste non resta bloccato.
 */
export function createTurn() {
  let since: number | null = null;
  let forced: 'fronte' | 'lato' | null = null;
  return (t: number, position: NonNullable<ReturnType<typeof support>>) => {
    const clear = position === 'fronte' || position === 'lato';
    if (!clear) since ??= t;
    if (since !== null && t - since >= TURN_MS) {
      forced ??= position === 'fronte' || position === 'mezzo-fronte' ? 'fronte' : 'lato';
    }
    return { view: forced ?? (clear ? position : null), forced: !!forced };
  };
}
