// Vista automatica (T-927): segnali che non dipendono da come è girata la persona. Senza DOM.
// Il telefono è a terra e quasi dritto: le altezze nell'immagine sono altezze vere.
import { createCounter } from './count';
import { createReady } from './ready';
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
 * Soglie dello squat, in frazioni di quanto misurato in piedi.
 * - `up*`: tornati in cima.
 * - `down*`: in basso. Squat a 0,72 = ginocchio circa 105°; a mezza corsa il bacino resta a 0,8.
 * - `legs`, `torso`: indizi che la discesa non è solo distanza (allontanandosi tutto
 *   rimpicciolisce insieme): le gambe calano rispetto al busto, oppure le spalle scendono più
 *   di quanto il busto si accorcia. Ne basta uno: di lato con il busto inclinato il primo non si
 *   vede. Con 0,92 per le gambe bastava un piccolo errore del modello per contare chi si allontana.
 * - `knee`: altezza del ginocchio su quella del bacino. A gambe tese è 0,5 a ogni distanza; con le
 *   cosce parallele 1. I due indizi sopra dipendono dal busto, che girandosi cambia: da soli non
 *   bastano.
 */
const RISE = {
  upHip: 0.9,
  upShoulder: 0.9,
  hip: 0.72,
  shoulder: 0.83,
  legs: 0.85,
  torso: 0.85,
  knee: 0.65,
};
/** In piedi le gambe sono circa 1,7 volte il busto; piegati scendono sotto 1,4. */
const STANDING_LEGS = 1.35;
/** Affondi: ci si ferma anche a gambe divaricate, con il bacino a circa 1,25 busti. */
const STANDING_LUNGE = 1.15;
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
// Nello squat le braccia tese arrivano quasi lì: si scarta solo più in basso (circa 1 cm in meno).
const HANDS_PICK = 0.043;
const SAT = 0.2; // bacino quasi a terra: nello squat profondo resta sopra 0,3
const FEET = 0.12; // spostamento ammesso di un piede, in altezze di spalle
/**
 * Ponte: bacino rispetto al ginocchio, ×100. A terra circa 15, in alto circa 70; dal vero le
 * cime arrivano anche solo a 55, mezzo ponte a circa 40.
 */
export const BRIDGE = { lo: 35, hi: 45 };
/**
 * Ponte: sdraiandosi e alzandosi le spalle si avvicinano ai piedi. Sotto questa parte della
 * distanza orizzontale dell'ultimo riposo, la salita non vale.
 */
const BRIDGE_REST = 0.8;
/** Nessuno per più di così: il riposo di prima non vale più. */
const BRIDGE_LOST_MS = 1000;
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
export const missingPart = (frame: NonNullable<Frame>, id?: string): string | undefined =>
  PARTS.find(
    ([i]) =>
      // Il conteggio degli affondi non usa le ginocchia: non si chiedono.
      !(id === 'affondi' && i === 25) &&
      [frame[i]!, frame[i + 1]!].every(
        (p) => p.v < 0.5 || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1,
      ),
  )?.[1];

/** Che cosa dire prima di partire, in vista automatica. */
export function autoFraming(frame: Frame, exercise: Exercise, size: Size): string {
  if (!frame) return framing(frame, exercise, size);
  const missing = missingPart(frame, exercise.id);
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
  // Senza ginocchia `knee` non è un numero: ci arrivano solo gli affondi, che non lo usano.
  if (!shoulders.length || !hips.length || !ankles.length) return null;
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
function read(frame: Frame, size: Size, id?: AutoId): Body | Pick<Reading, 'skip' | 'missing'> {
  if (!frame) return { skip: 'nessuno' };
  const missing = missingPart(frame, id);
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

const handsLow = (b: Body | null, floor: number, height: number, limit = HANDS_LOW): boolean =>
  !!b && b.wrists.some((w) => floor - w.y < limit * height);

/** Squat: discesa di spalle e bacino rispetto alla posizione in piedi. */
function createRise(): Auto {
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
          handsLow(body(frame!, size), ref.floor, ref.shoulder, HANDS_PICK)
        ) {
          flag ??= 'mani a terra';
        }
        return { ...none, ...b };
      }
      // Dopo un buco non si sa che cosa è successo: si riparte da in piedi.
      if (t - lastSeen > 1000) [still, down, flag, upAt, low] = [null, false, null, null, null];
      lastSeen = t;
      // Mediana di ogni punto prima delle differenze: un salto di un fotogramma sparisce.
      const [shoulderY, hipY, floor, torso, x, kneeY] = filter([
        b.shoulder.y,
        b.hip.y,
        b.floor,
        Math.hypot(b.shoulder.x - b.hip.x, b.shoulder.y - b.hip.y),
        b.hip.x,
        b.knee.y,
      ]) as [number, number, number, number, number, number];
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
        const near = !ref || Math.abs(shoulder / ref.shoulder - 1) < 0.1;
        // Fino alla prima ripetizione ci si può spostare: vale subito. Poi un'altezza diversa
        // vale solo dopo una sosta lunga.
        // Chi si sposta tiene lo stesso rapporto gambe/busto: in fondo, da dietro, no.
        const moved = !!ref && t - still!.t >= RESTILL_MS && legs > RISE.legs * ref.legs;
        if (near || !counting || (count === 0 && !down) || moved) {
          // Riferimento nuovo (si è spostato): la discesa vista prima non vale più.
          if (!near) [down, flag] = [false, null];
          ref = { floor, shoulder, hip, legs, torso };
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
      const straight = bent > RISE.legs * ref.legs;
      if (straight && s >= RISE.upShoulder && s <= CLOSER) fitAt = t;
      // Prima del via non si tiene traccia delle discese.
      if (!counting) [down, flag, low] = [false, null, null];
      if (s >= RISE.upShoulder && h >= RISE.upHip) {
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
      if (handsLow(b, ref.floor, ref.shoulder, HANDS_PICK)) flag ??= 'mani a terra';
      // Una ripetizione lenta si muove: conta solo la sosta, non il tempo sotto la soglia.
      if (h > RISE.hip) low = null;
      else if (!low || Math.abs(h - low.h) > LOW_STILL) low = { t, h };
      else if (t - low.t >= LOW_MS) flag ??= 'troppo lungo';
      const apart = bent <= RISE.legs * ref.legs || s <= (RISE.torso * torso) / ref.torso;
      const folded = ref.floor - kneeY >= RISE.knee * (ref.floor - hipY);
      if (h <= RISE.hip && s <= RISE.shoulder && apart && folded) down = true;
      return reading;
    },
  };
}

/**
 * Affondi. Il segnale è l'altezza del bacino in lunghezze di busto, 1 = in piedi: non cambia
 * avvicinandosi o allontanandosi, quindi non serve guardare i piedi.
 */
const LUNGE = {
  stand: 1.7, // altezza del bacino in piedi, in busti: vale finché non si vede di più
  low: 0.66, // in basso, se si parte da 0,8 (passo lungo: 0,6 stature)…
  slope: 0.3, // …e più su se si parte da più in alto: un passo corto ha più corsa
  top: 0.9, // più in alto si è a piedi uniti: non è la cima dell'affondo
  drop: 0.12, // corsa minima, in discesa e in risalita: metà di quella a passo lungo
  back: 0.06, // risalita che fa ripartire la cima
};
/** Focale di una fotocamera principale, in lati lunghi dell'immagine. */
const FOCAL = 0.74;
const SMOOTH_MS = 300; // mediana del segnale
const TORSO_MS = 500; // il busto cambia piano: solo con la distanza

/** Squat e affondi: soglie di uscita e di rientro ×100, per i risultati. */
export const riseThresholds = (id: 'squat' | 'affondi') =>
  id === 'squat'
    ? { lo: 100 * RISE.hip, hi: 100 * RISE.upHip }
    : { lo: 100 * LUNGE.low, hi: 100 * (LUNGE.low + LUNGE.drop) };

/**
 * Righe dell'immagine in altezze vere, in distanze dal telefono. Il telefono inclinato verso
 * l'alto schiaccia le parti alte: senza correzione il busto sembra più corto di un sesto. Il
 * pavimento è all'altezza del telefono, quindi dà l'inclinazione.
 */
function heights(size: Size, floor: number) {
  const f = FOCAL * Math.max(size.w, size.h);
  const angle = (y: number) => Math.atan((size.h / 2 - y) / f);
  return (y: number) => Math.tan(angle(y) - angle(floor));
}

/** Affondi: discesa del bacino dall'ultima cima, a piedi uniti o divaricati. */
function createLunge(): Auto {
  const filter = smooth();
  let floor: number | null = null;
  let torso = 0;
  let recent: { t: number; v: number }[] = [];
  /** Altezza del bacino in piedi, in busti. */
  let stand: number | null = null;
  let refAt = -Infinity;
  let still: { t: number; v: number; n: number; sum: number } | null = null;
  /** Ultima volta fuori dal basso: chi ci resta troppo va avvisato. */
  let highAt: number | null = null;
  let top = 0;
  let bottom = 0;
  let downAt: number | null = null;
  let flag: Reject | null = null;
  let lastSeen = -Infinity;
  let count = 0;
  const rejected: Auto['rejected'] = {};
  return {
    get count() {
      return count;
    },
    get ready() {
      return stand !== null;
    },
    rejected,
    fresh: (t) => t - refAt <= FRESH_MS,
    lost: (t) => highAt !== null && t - highAt > LOST_MS,
    push(t, frame, size, counting = true) {
      highAt ??= t;
      const b = read(frame, size, 'affondi');
      if (!('floor' in b)) return { visible: false, angle: null, counted: false, ...b };
      const gap = t - lastSeen;
      lastSeen = t;
      // Dopo un buco non si sa che cosa è successo: si riparte da qui.
      if (gap > 1000) [torso, recent, still, top, downAt, flag] = [0, [], null, 0, null, null];
      // Anche i punti coperti: la media di due lati non salta quando uno sparisce, e nell'affondo
      // il solo piede tutto a terra è quello davanti.
      const mean = (i: number, axis: 'x' | 'y') => (frame![i]![axis] + frame![i + 1]![axis]) / 2;
      const [hipY, shoulderY, dx, ankle] = filter([
        mean(23, 'y') * size.h,
        mean(11, 'y') * size.h,
        (mean(11, 'x') - mean(23, 'x')) * size.w,
        Math.max(frame![27]!.y, frame![28]!.y) * size.h,
      ]) as [number, number, number, number];
      // Il pavimento non si muove: la caviglia davanti a volte sparisce, e quella dietro è alzata.
      floor = floor === null ? ankle : floor + (ankle - floor) * (ankle > floor ? 0.1 : 0.004);
      const high = heights(size, floor);
      const long = Math.hypot(high(shoulderY) - high(hipY), dx / FOCAL / Math.max(size.w, size.h));
      torso = torso ? torso + (long - torso) * Math.min(1, gap / TORSO_MS) : long;
      const now = high(hipY) / Math.max(1e-3, torso);
      recent = [...recent, { t, v: now }].filter((r) => t - r.t <= SMOOTH_MS);
      const sorted = recent.map((r) => r.v).sort((a, c) => a - c);
      const value = (sorted[(sorted.length - 1) >> 1]! + sorted[sorted.length >> 1]!) / 2;

      // Fermo in piedi, anche a gambe divaricate. Prima del via si misura a piedi uniti.
      if (!still || Math.abs(value - still.v) > 0.1) still = { t, v: value, n: 0, sum: 0 };
      still.n++;
      still.sum += value;
      const usual = still.sum / still.n;
      if (t - still.t >= STILL_MS && usual >= STANDING_LUNGE) {
        refAt = t;
        if (stand === null) stand = Math.max(LUNGE.stand, usual);
        else if ((!counting || count === 0) && usual > 0.95 * stand) {
          stand += 0.05 * (usual - stand);
        }
      }
      if (stand === null) return { visible: true, angle: null, skip: 'postura', counted: false };

      const u = value / stand;
      const reading = { visible: true, angle: 100 * u, counted: false };
      if (!counting) [top, bottom, downAt, flag] = [u, u, null, null];
      if (downAt === null) {
        highAt = t;
        if (u > top || u >= bottom + LUNGE.back) [top, bottom] = [u, u];
        const limit = LUNGE.low + LUNGE.slope * (Math.min(LUNGE.top, top) - 0.8);
        if (u <= Math.min(limit, top - LUNGE.drop)) downAt = t;
      }
      bottom = Math.min(bottom, u);
      if (downAt === null) return reading;
      if (u < SAT) flag ??= 'seduto';
      if (handsLow(b, floor, 2.7 * Math.hypot(b.shoulder.x - b.hip.x, b.shoulder.y - b.hip.y)))
        flag ??= 'mani a terra';
      if (t - downAt >= LOW_MS) flag ??= 'troppo lungo';
      // Basta risalire della corsa minima: tornare alla cima vera, a passo lungo, non è sicuro.
      if (u >= bottom + LUNGE.drop) {
        if (flag) rejected[flag] = (rejected[flag] ?? 0) + 1;
        else {
          count++;
          reading.counted = true;
        }
        [downAt, flag] = [null, null];
      }
      return reading;
    },
  };
}

/** Ponte: altezza del bacino rispetto al ginocchio, tra spalle e caviglie a terra. */
function createBridge(): Auto {
  const counter = createCounter('basso', BRIDGE);
  let filter = smooth();
  let count = 0;
  let restAnkles: Spot[] | null = null;
  /** Ultimo riposo: distanza orizzontale tra spalle e caviglie, e dove stavano le caviglie. */
  let rest: { length: number; ankle: number } | null = null;
  const lying = createReady('ponte');
  let seenAt = 0;
  let started = false;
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
      // Al via vale la posa del via, non quello che si è visto prima.
      if (counting && !started) rest = restAnkles = null;
      started = counting;
      if (frame) seenAt = t;
      else if (t - seenAt > BRIDGE_LOST_MS) {
        rest = restAnkles = null;
        // Anche la mediana riparte: non deve mescolare i corpi di prima con quelli di dopo.
        filter = smooth();
      }
      // Sdraiati nella posa giusta e fermi da un secondo.
      const still = lying(t, frame, size).ok;
      const found = read(frame, size);
      // Dalla testa o dai piedi il corpo accorciato sembra assurdo: prima si guarda la vista.
      const odd = 'skip' in found && found.skip === 'scheletro';
      const b = odd ? body(frame!, size) : found;
      if (!b || !('floor' in b)) return { ...none, ...found };
      const floor = (b.floor + b.shoulder.y) / 2;
      // Per la guardia la media dei due lati, anche coperti: di tre quarti i due piedi non hanno la
      // stessa x, e passare da uno all'altro sembrerebbe uno spostamento.
      const across = (i: number) => ((frame![i]!.x + frame![i + 1]!.x) / 2) * size.w;
      const [knee, hip, shoulder, length, chest, feet] = filter([
        floor - b.knee.y,
        floor - b.hip.y,
        floor - b.shoulder.y,
        Math.abs(b.shoulder.x - b.ankles[0]!.x),
        across(11),
        across(27),
      ]) as [number, number, number, number, number, number];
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
      // Le spalle andate verso i piedi: ci si sta alzando o sdraiando, non è il ponte. Se invece
      // si sono mossi i piedi, o si è di nuovo sdraiati e fermi altrove, il riposo è quello nuovo.
      const span = Math.abs(chest - feet);
      const near = BRIDGE_REST * (rest?.length ?? 0);
      const moved = rest !== null && span < near && Math.abs(across(11) - rest.ankle) < near;
      if (moved && !(still && angle < BRIDGE.lo)) return skip('postura');
      if (angle < BRIDGE.lo) rest = { length: span, ankle: feet };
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

export const createAuto = (id: AutoId): Auto =>
  id === 'ponte' ? createBridge() : id === 'affondi' ? createLunge() : createRise();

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
