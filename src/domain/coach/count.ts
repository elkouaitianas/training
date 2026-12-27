// Conteggio delle ripetizioni, tenuta del plank, taratura e misure della serie. Senza DOM.
import type { Exercise, Hands, Hip, Measure, Skip, Thresholds } from './pose';

/** Durata minima di una ripetizione. */
const MIN_REP_MS = 500;
/** Dopo questo tempo senza punti la ripetizione iniziata si perde. */
const MAX_GAP_MS = 1000;
/** Di fronte: oltre questo spostamento (in larghezze di spalle) le mani si sono mosse. */
const MAX_HANDS = 0.4;

/** Mediana degli ultimi 3 valori: toglie i salti di un solo fotogramma. */
function median3() {
  let last: number[] = [];
  return {
    push(value: number): number {
      last = [...last, value].slice(-3);
      const sorted = [...last].sort((a, b) => a - b);
      const mid = (sorted.length - 1) / 2;
      return (sorted[Math.floor(mid)]! + sorted[Math.ceil(mid)]!) / 2;
    },
    clear: () => void (last = []),
  };
}

/**
 * Macchina a stati con due soglie (isteresi). Una ripetizione va dal riposo alla posizione
 * attiva e torna al riposo: a metà non conta. Con `hip`, al ritorno anche il bacino deve aver
 * ripreso il 60% della discesa: in fondo allo squat il modello a volte sbaglia la gamba.
 * Con `hands` (di fronte) le mani devono restare dove erano a riposo: chi si alza, si
 * inginocchia o cammina le sposta.
 */
export function createCounter(rest: Exercise['rest'], { lo, hi }: Thresholds) {
  const filter = median3();
  const height = median3();
  let phase: 'attesa' | 'riposo' | 'attiva' = 'attesa';
  let leftRest = 0;
  let lastSeen = -Infinity;
  let count = 0;
  /** Bacino all'ultimo riposo e nel punto più basso da allora (`y` cresce verso il basso). */
  let restHip = 0;
  let lowHip = 0;
  const wrists = [median3(), median3(), median3(), median3()];
  let restWrists: number[] | null = null;
  return {
    get count() {
      return count;
    },
    /** `angle` nullo = fotogramma da ignorare. Ritorna vero quando conta. */
    push(t: number, angle: number | null, hip?: Hip, hands?: Hands): boolean {
      if (angle === null) return false;
      if (t - lastSeen > MAX_GAP_MS) {
        filter.clear();
        height.clear();
        wrists.forEach((w) => w.clear());
        phase = 'attesa';
      }
      lastSeen = t;
      const value = filter.push(angle);
      const y = hip ? height.push(hip.y) : 0;
      lowHip = Math.max(lowHip, y);
      const at = hands?.at.map((v, i) => wrists[i]!.push(v));
      const moved = (i: number) =>
        Math.hypot(at![i]! - restWrists![i]!, at![i + 1]! - restWrists![i + 1]!) >
        MAX_HANDS * hands!.scale;
      if (phase === 'attiva' && at && restWrists && (moved(0) || moved(2))) phase = 'attesa';
      const atRest = rest === 'alto' ? value > hi : value < lo;
      const atActive = rest === 'alto' ? value < lo : value > hi;
      if (atRest) {
        const drop = lowHip - restHip;
        // Una discesa minima non dice nulla: vale solo l'angolo.
        if (phase === 'attiva' && hip && drop > 0.15 * hip.torso && y > restHip + 0.4 * drop) {
          return false;
        }
        const done = phase === 'attiva' && t - leftRest >= MIN_REP_MS;
        phase = 'riposo';
        leftRest = t;
        restHip = lowHip = y;
        restWrists = at ?? null;
        if (done) count++;
        return done;
      }
      if (atActive && phase === 'riposo') phase = 'attiva';
      return false;
    },
  };
}

/** Somma il tempo in cui il corpo resta appoggiato e in linea. */
export function createHold(minLine: number) {
  const filter = median3();
  let total = 0;
  let previous: number | null = null;
  return {
    get seconds() {
      return Math.floor(total / 1000);
    },
    /** Ritorna vero se ha contato un secondo in più. */
    push(t: number, angle: number | null, supported: boolean): boolean {
      const before = Math.floor(total / 1000);
      if (angle === null || !supported || filter.push(angle) < minLine) {
        previous = null;
        if (angle === null || !supported) filter.clear();
        return false;
      }
      // Un buco più lungo di mezzo secondo è un'interruzione.
      if (previous !== null && t - previous <= 500) total += t - previous;
      previous = t;
      return Math.floor(total / 1000) > before;
    },
  };
}

/**
 * Soglie da una serie di prova: ingresso al 65% e uscita al 30% dell'escursione.
 * `null` se il movimento visto è troppo piccolo.
 */
export function calibrate(rest: Exercise['rest'], angles: readonly number[]): Thresholds | null {
  const filter = median3();
  const sorted = angles.map((a) => filter.push(a)).sort((a, b) => a - b);
  if (sorted.length < 10) return null;
  const at = (q: number) => sorted[Math.round(q * (sorted.length - 1))]!;
  // 10° e 90° percentile: in fondo il modello a volte dà angoli assurdi, e gli estremi
  // renderebbero le soglie troppo severe per le serie seguenti.
  const [min, max] = [at(0.1), at(0.9)];
  const range = max - min;
  if (range < 30) return null;
  const [low, high] = rest === 'alto' ? [0.35, 0.7] : [0.3, 0.65];
  return { lo: Math.round(min + low * range), hi: Math.round(min + high * range) };
}

export const CALIBRATION_REPS = 5;

/** Istante, angolo, bacino e mani di un fotogramma usato. */
export type Sample = [t: number, angle: number, hip?: Hip, hands?: Hands];

/**
 * Taratura in diretta: a ogni fotogramma ricava le soglie da quanto visto e riconta. Con 5
 * ripetizioni è finita: quello che segue (alzarsi, raggiungere il telefono) non entra.
 */
export function createCalibration(rest: Exercise['rest']) {
  const samples: Sample[] = [];
  let found: { thresholds: Thresholds; reps: number } | null = null;
  return {
    get reps() {
      return found?.reps ?? 0;
    },
    /** Le soglie, solo se riprovate sulla taratura contano 5 ripetizioni. */
    get thresholds(): Thresholds | null {
      return found?.reps === CALIBRATION_REPS ? found.thresholds : null;
    },
    /** Vero quando la taratura è finita. */
    push(...sample: Sample): boolean {
      samples.push(sample);
      const thresholds = calibrate(
        rest,
        samples.map(([, angle]) => angle),
      );
      if (!thresholds) return false;
      const counter = createCounter(rest, thresholds);
      for (const s of samples) counter.push(...s);
      found = { thresholds, reps: counter.count };
      return counter.count >= CALIBRATION_REPS;
    },
  };
}

/** Il messaggio cambia solo se quello nuovo dura: niente scatti. */
export function createSteady(needed = 700) {
  let shown = '';
  let candidate = '';
  let since = 0;
  return (t: number, text: string): string => {
    if (text !== candidate) [candidate, since] = [text, t];
    if (!shown || t - since >= needed) shown = candidate;
    return shown;
  };
}

/** La frase da dire: solo quando cambia, al massimo una ogni 3 s. */
export function createAnnouncer(pause = 3000) {
  let said = '';
  let at = -Infinity;
  return (t: number, text: string): string | null => {
    if (text === said || t - at < pause) return null;
    [said, at] = [text, t];
    return text;
  };
}

/** Riavvia il rilevamento se lo scheletro resta non plausibile per 1 s. */
export function createWatchdog(limit = 1000) {
  let since: number | null = null;
  return (t: number, implausible: boolean): boolean => {
    if (!implausible) since = null;
    else since ??= t;
    if (since === null || t - since < limit) return false;
    since = null;
    return true;
  };
}

/** Si parte solo dopo 2 s di fila con l'inquadratura buona. */
export function createGate(needed = 2000) {
  let since: number | null = null;
  return (t: number, ok: boolean): boolean => {
    if (!ok) since = null;
    else since ??= t;
    return since !== null && t - since >= needed;
  };
}

/** Percentuali dei fotogrammi di una serie, estremi del segnale filtrato e soglie usate. */
export interface Reasons {
  used: number;
  none: number;
  hidden: number;
  implausible: number;
  posture: number;
  /** Ponte visto dalla testa o dai piedi (vista automatica). */
  view?: number;
  /** Movimenti visti ma non contati, con il motivo (vista automatica). */
  rejected?: Partial<Record<string, number>>;
  /** La parte del corpo più spesso mancante. */
  part?: string;
  min?: number;
  max?: number;
  lo: number;
  hi: number;
}

export function createTally() {
  const filter = median3();
  const frames: Record<Skip | 'usati', number> = {
    usati: 0,
    nessuno: 0,
    punti: 0,
    scheletro: 0,
    postura: 0,
    vista: 0,
  };
  const parts = new Map<string, number>();
  const values: { min?: number; max?: number } = {};
  let lastSeen = -Infinity;
  return {
    push(t: number, { skip, missing, angle }: Pick<Measure, 'skip' | 'missing' | 'angle'>): void {
      frames[skip ?? 'usati']++;
      if (missing) parts.set(missing, (parts.get(missing) ?? 0) + 1);
      if (skip || angle === null) return;
      // Lo stesso filtro del contatore, buchi compresi.
      if (t - lastSeen > MAX_GAP_MS) filter.clear();
      lastSeen = t;
      const value = filter.push(angle);
      values.min = Math.min(values.min ?? value, value);
      values.max = Math.max(values.max ?? value, value);
    },
    result({ lo, hi }: Thresholds): Reasons {
      const total = Object.values(frames).reduce((a, b) => a + b, 0);
      const pct = (n: number) => (total ? Math.round((n * 100) / total) : 0);
      const part = [...parts].sort((a, b) => b[1] - a[1])[0]?.[0];
      return {
        used: pct(frames.usati),
        none: pct(frames.nessuno),
        hidden: pct(frames.punti),
        implausible: pct(frames.scheletro),
        posture: pct(frames.postura),
        ...(frames.vista && { view: pct(frames.vista) }),
        ...(part && { part }),
        ...values,
        lo,
        hi,
      };
    },
  };
}

export interface Stats {
  /** Percentuale di fotogrammi con i punti necessari visibili. */
  visiblePct: number;
  /** Analisi al secondo: media e minuto peggiore. */
  fps: number;
  fpsWorst: number;
  durationS: number;
}

/** `times`: istante di ogni analisi; `visible`: quante avevano i punti necessari. */
export function stats(
  start: number,
  end: number,
  times: readonly number[],
  visible: number,
): Stats {
  const duration = Math.max(0, end - start);
  const perSecond = (n: number, ms: number) => (ms > 0 ? Math.round((n * 10_000) / ms) / 10 : 0);
  const fps = perSecond(times.length, duration);
  // Minuti interi; l'ultimo pezzo conta solo se dura almeno 10 s.
  const minutes: number[] = [];
  for (let from = start; end - from >= 10_000; from += 60_000) {
    const to = Math.min(from + 60_000, end);
    minutes.push(
      perSecond(times.filter((t) => t >= from && (t < to || to === end)).length, to - from),
    );
  }
  return {
    visiblePct: times.length ? Math.round((visible * 100) / times.length) : 0,
    fps,
    fpsWorst: minutes.length ? Math.min(...minutes) : fps,
    durationS: Math.round(duration / 1000),
  };
}
