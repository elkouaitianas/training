// Conteggio delle ripetizioni, tenuta del plank, taratura e misure della serie. Senza DOM.
import type { Exercise, Thresholds } from './pose';

/** Durata minima di una ripetizione. */
const MIN_REP_MS = 500;
/** Dopo questo tempo senza punti la ripetizione iniziata si perde. */
const MAX_GAP_MS = 1000;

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
 * attiva e torna al riposo: a metà non conta.
 */
export function createCounter(rest: Exercise['rest'], { lo, hi }: Thresholds) {
  const filter = median3();
  let phase: 'attesa' | 'riposo' | 'attiva' = 'attesa';
  let leftRest = 0;
  let lastSeen = -Infinity;
  let count = 0;
  return {
    get count() {
      return count;
    },
    /** `angle` nullo = fotogramma da ignorare. Ritorna vero quando conta. */
    push(t: number, angle: number | null): boolean {
      if (angle === null) return false;
      if (t - lastSeen > MAX_GAP_MS) {
        filter.clear();
        phase = 'attesa';
      }
      lastSeen = t;
      const value = filter.push(angle);
      const atRest = rest === 'alto' ? value > hi : value < lo;
      const atActive = rest === 'alto' ? value < lo : value > hi;
      if (atRest) {
        const done = phase === 'attiva' && t - leftRest >= MIN_REP_MS;
        phase = 'riposo';
        leftRest = t;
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
  const [min, max] = [at(0.02), at(0.98)];
  const range = max - min;
  if (range < 30) return null;
  const [low, high] = rest === 'alto' ? [0.35, 0.7] : [0.3, 0.65];
  return { lo: Math.round(min + low * range), hi: Math.round(min + high * range) };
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
