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

/**
 * Soglie di squat e affondi, in frazioni di quanto misurato in piedi.
 * - `up*`: tornati in cima. Nell'affondo le gambe restano divaricate: il bacino sta più basso.
 * - `down*`: in basso. Squat a 0,72 = ginocchio circa 105°; a mezza corsa il bacino resta a 0,8.
 * - `legs`, `torso`: indizi che la discesa non è solo distanza (allontanandosi tutto
 *   rimpicciolisce insieme): le gambe calano rispetto al busto, oppure le spalle scendono più
 *   di quanto il busto si accorcia. Ne basta uno: di lato con il busto inclinato il primo non si
 *   vede. Con 0,92 per le gambe bastava un piccolo errore del modello per contare chi si allontana.
 */
const RISES = {
  squat: { upHip: 0.9, upShoulder: 0.9, hip: 0.72, shoulder: 0.83, legs: 0.85, torso: 0.85 },
  affondi: { upHip: 0.72, upShoulder: 0.82, hip: 0.8, shoulder: 1, legs: 0.6, torso: 0 },
};
/**
 * Affondi: il riferimento preso a gambe già divaricate è basso. In piedi il bacino è almeno
 * a 1,55 busti da terra.
 */
const LUNGE_HIP = 1.55;
/** Le stesse soglie del bacino ×100, per i risultati. */
export const riseThresholds = (id: 'squat' | 'affondi') => ({
  lo: 100 * RISES[id].hip,
  hi: 100 * RISES[id].upHip,
});
/**
 * In piedi le gambe sono circa 1,7 volte il busto; piegati scendono sotto 1,4. Negli affondi
 * sul posto ci si ferma anche a gambe divaricate, circa 1,25.
 */
const STANDING_LEGS = { squat: 1.35, affondi: 1.15 };
const STILL_MS = 700; // fermo: abbastanza per non prendere il riferimento in movimento
const RESTILL_MS = 2500; // fermo a lungo con un'altezza diversa: si è spostato
const STILL = 0.04; // oscillazione ammessa da fermo, in altezze di spalle
const MIN_REP_MS = 600; // più veloce è un salto del modello
const LOW_MS = 5000; // fermi in basso così a lungo è una seduta, non una ripetizione
const LOW_STILL = 0.08; // oscillazione del bacino ammessa per dirsi fermi in basso
const FRESH_MS = 1000; // al via il riferimento deve essere di adesso
const LOST_MS = 6000; // così a lungo senza tornare all'altezza del riferimento: va ripreso
const CLOSER = 1.15; // più alto di così rispetto al riferimento: ci si è avvicinati
const HANDS_LOW = 0.05; // polsi quasi all’altezza delle caviglie: si sta prendendo qualcosa
const SAT = 0.2; // bacino quasi a terra: nello squat profondo resta sopra 0,3
const FEET = 0.12; // spostamento ammesso di un piede, in altezze di spalle
/** Ponte: bacino rispetto al ginocchio, ×100. A terra circa 15, in alto circa 70. */
export const BRIDGE = { lo: 35, hi: 55 };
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
  /** Il riferimento è di adesso: si può dare il via. */
  fresh(t: number): boolean;
  /** Da troppo tempo il riferimento manca o non vale più: senza fermarsi non si conta. */
  lost(t: number): boolean;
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
function createRise(id: 'squat' | 'affondi'): Auto {
  const limits = RISES[id];
  const filter = smooth();
  /** La posizione in piedi: pavimento, altezze, gambe su busto e piedi. */
  let ref: {
    floor: number;
    shoulder: number;
    hip: number;
    legs: number;
    torso: number;
  } | null = null;
  let refAt = -Infinity;
  /** Ultima volta in alto: i piedi si confrontano con questa, così uno spostamento lento non pesa. */
  let last: { x: number; ankles: Spot[] } = { x: 0, ankles: [] };
  /** Da quando il bacino è fermo in basso, e dove. */
  let low: { t: number; h: number } | null = null;
  /** Ultimo istante in cui l'altezza era quella del riferimento. */
  let fitAt: number | null = null;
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
    fresh: (t) => t - refAt <= FRESH_MS,
    lost: (t) => fitAt !== null && t - fitAt > LOST_MS,
    push(t, frame, size, counting = true) {
      fitAt ??= t;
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
      if (t - lastSeen > 1000) [still, down, flag, upAt, low] = [null, false, null, null, null];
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
      else if (legs >= STANDING_LEGS[id] && t - still!.t >= STILL_MS) {
        // Nel riferimento degli affondi le gambe possono essere già divaricate.
        const tall = id === 'affondi' ? Math.max(hip, LUNGE_HIP * torso) : hip;
        const top = shoulder + tall - hip;
        const near = !ref || Math.abs(top / ref.shoulder - 1) < 0.1;
        // Prima del via ci si può spostare: vale subito. In serie un'altezza diversa vale solo
        // dopo una sosta lunga.
        // Chi si sposta tiene lo stesso rapporto gambe/busto: in fondo, da dietro, no.
        const moved = !!ref && t - still!.t >= RESTILL_MS && legs > limits.legs * ref.legs;
        // Affondi: gambe divaricate alla stessa altezza confermano il riferimento a piedi
        // uniti, non lo sostituiscono: lì una caviglia coperta alza il pavimento.
        if (id === 'affondi' && ref && near && legs < 0.8 * ref.legs) refAt = t;
        else if (near || !counting || moved) {
          // Riferimento nuovo (si è spostato): la discesa vista prima non vale più.
          if (!near) [down, flag] = [false, null];
          ref = { floor, shoulder: top, hip: tall, legs: tall / (top - tall), torso };
          refAt = t;
        }
      }
      if (!ref) return { visible: true, angle: null, skip: 'postura', counted: false };

      // In fondo il modello a volte sbaglia le caviglie: il pavimento è quello visto in piedi.
      const s = (ref.floor - shoulderY) / ref.shoulder;
      const h = (ref.floor - hipY) / ref.hip;
      const bent = (ref.floor - hipY) / Math.max(1, hipY - shoulderY);
      const reading = { visible: true, angle: 100 * h, counted: false };
      // All’altezza del riferimento e a gambe tese: chi si è avvicinato ci passa solo piegandosi.
      const straight = bent > limits.legs * ref.legs;
      if (straight && s >= limits.upShoulder && s <= CLOSER) fitAt = t;
      // Prima del via non si tiene traccia delle discese.
      if (!counting) [down, flag, low] = [false, null, null];
      if (s >= limits.upShoulder && h >= limits.upHip) {
        let counted = false;
        if (down && upAt !== null && t - upAt >= MIN_REP_MS) {
          // Al ritorno, quando si vede bene. Chi cammina sposta il bacino e tutti e due i
          // piedi: uno solo dei due indizi può essere un errore del modello.
          const limit = FEET * ref.shoulder;
          if (Math.abs(x - last.x) > limit && !footStill(last.ankles, b.ankles, limit)) {
            flag ??= 'piedi spostati';
          }
          if (flag) rejected[flag] = (rejected[flag] ?? 0) + 1;
          else {
            count++;
            counted = true;
          }
        }
        [down, flag, upAt, low] = [false, null, t, null];
        last = { x, ankles: b.ankles };
        return { ...reading, counted };
      }
      if (h < SAT) flag ??= 'seduto';
      if (handsLow(b, ref.floor, ref.shoulder)) flag ??= 'mani a terra';
      // Una ripetizione lenta si muove: conta solo la sosta, non il tempo sotto la soglia.
      if (h > limits.hip) low = null;
      else if (!low || Math.abs(h - low.h) > LOW_STILL) low = { t, h };
      else if (t - low.t >= LOW_MS) flag ??= 'troppo lungo';
      const apart = bent <= limits.legs * ref.legs || s <= (limits.torso * torso) / ref.torso;
      if (h <= limits.hip && s <= limits.shoulder && apart) down = true;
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
    fresh: () => true,
    lost: () => false,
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

export const createAuto = (id: AutoId): Auto => (id === 'ponte' ? createBridge() : createRise(id));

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
