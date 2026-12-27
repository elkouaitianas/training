// Sagoma dai punti veri (T-929): che cosa disegnare, quanto riquadro e quando si esce. Senza DOM.
import { capsulePath } from '../../src/animation/capsule';
import type { Frame, Point, Size } from './pose';

/** Riquadro in pixel dello schermo: in piedi verticale, a terra largo. */
export const BOX = { standing: { w: 82, h: 146 }, floor: { w: 146, h: 112 } };

/** Braccia e gambe: gli estremi di ogni tratto. Prima le gambe, poi le braccia. */
const LIMBS = [
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
] as const;
const LEGS = 4;
/** Visibilità 0,5 con isteresi: sotto 0,35 si perde, sopra 0,65 torna, se dura 200 ms. */
const SEEN = 0.5;
const LOSE = 0.35;
const GAIN = 0.65;
const HOLD_MS = 200;
const DIM = 0.4;

/** Per ogni tratto di `LIMBS`: si vede bene. */
export function createVisibility() {
  let solid: boolean[] | null = null;
  const since: (number | null)[] = LIMBS.map(() => null);
  return (t: number, frame: NonNullable<Frame>): readonly boolean[] => {
    const seen = LIMBS.map(([a, b]) => Math.min(frame[a]!.v, frame[b]!.v));
    if (!solid) return (solid = seen.map((v) => v >= SEEN));
    solid = solid.map((now, i) => {
      if (now ? seen[i]! >= LOSE : seen[i]! < GAIN) {
        since[i] = null;
        return now;
      }
      since[i] ??= t;
      if (t - since[i]! < HOLD_MS) return now;
      since[i] = null;
      return !now;
    });
    return solid;
  };
}

/** Interpolazione lineare tra due campioni: `k` da 0 (il primo) a 1 (il secondo). */
export const between = (from: NonNullable<Frame>, to: NonNullable<Frame>, k: number): Point[] =>
  to.map((p, i) => {
    const q = from[i]!;
    return { x: q.x + (p.x - q.x) * k, y: q.y + (p.y - q.y) * k, v: p.v };
  });

interface Spot {
  x: number;
  y: number;
}
const spot = (p: Point, size: Size): Spot => ({ x: p.x * size.w, y: p.y * size.h });
const middle = (a: Spot, b: Spot): Spot => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const length = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.y - b.y);

const torsoOf = (frame: NonNullable<Frame>, size: Size) => {
  const at = (i: number) => spot(frame[i]!, size);
  return {
    neck: middle(at(11), at(12)),
    pelvis: middle(at(23), at(24)),
    width: length(at(11), at(12)),
  };
};

/**
 * Unità dei raggi, in pixel dell'immagine: fissa per la serie. Di fronte in appoggio il busto si
 * accorcia: allora valgono le spalle.
 */
export function scale(frame: NonNullable<Frame>, size: Size): number {
  const { neck, pelvis, width } = torsoOf(frame, size);
  return Math.max(length(neck, pelvis), width) / 36;
}

export interface Shape {
  d: string;
  opacity: number;
}

/**
 * Le capsule della figura, come quella dell'app, in pixel dell'immagine. Le braccia incerte
 * spariscono, le gambe incerte si attenuano; busto e testa ci sono sempre. La testa è l'ultima.
 */
export function shapes(
  frame: NonNullable<Frame>,
  size: Size,
  k: number,
  solid: readonly boolean[],
): Shape[] {
  const at = (i: number): readonly [number, number] => [frame[i]!.x * size.w, frame[i]!.y * size.h];
  const { neck, pelvis, width } = torsoOf(frame, size);
  // Di profilo le spalle si sovrappongono: busto e arti più sottili.
  const side = width < 0.42 * 36 * k;
  const thin = side ? 0.85 : 1;
  const seg = (i: number, radii: readonly [number, number], opacity: number): Shape => ({
    d: capsulePath(at(LIMBS[i]![0]), at(LIMBS[i]![1]), radii[0] * k * thin, radii[1] * k * thin),
    opacity,
  });
  const dim: Shape[] = [];
  const full: Shape[] = [];
  LIMBS.forEach((_, i) => {
    const leg = i < LEGS;
    const lower = i % 2 === 1;
    const radii: [number, number] = leg
      ? lower
        ? [3.8, 2.8]
        : [5, 3.8]
      : lower
        ? [2.7, 2.2]
        : [3.2, 2.7];
    if (solid[i]) full.push(seg(i, radii, 1));
    else if (leg) dim.push(seg(i, radii, DIM));
  });
  const [top, bottom] = side ? [6.5, 5.5] : [10, 8];
  const torso = {
    d: capsulePath([neck.x, neck.y], [pelvis.x, pelvis.y], top * k, bottom * k),
    opacity: 1,
  };
  const head = middle(spot(frame[7]!, size), spot(frame[8]!, size));
  const circle = capsulePath([head.x, head.y], [head.x, head.y], 7 * k, 7 * k);
  return [...dim, torso, ...full, { d: circle, opacity: 1 }];
}

/**
 * La parte dell'immagine nel riquadro. In piedi tutta. A terra tutta la larghezza e una fascia
 * verticale, centrata sul corpo al via e poi ferma: un ritaglio sul corpo nasconderebbe l'uscita.
 */
export function band(frame: NonNullable<Frame>, size: Size, floor: boolean) {
  if (!floor) return { x: 0, y: 0, w: size.w, h: size.h };
  const h = (size.w * BOX.floor.h) / BOX.floor.w;
  const ys = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].map((i) => frame[i]!.y * size.h);
  const center = (Math.min(...ys) + Math.max(...ys)) / 2;
  // Se la fascia sta nell'immagine non ne esce; altrimenti l'immagine sta in mezzo.
  const y = h < size.h ? Math.min(size.h - h, Math.max(0, center - h / 2)) : (size.h - h) / 2;
  return { x: 0, y, w: size.w, h };
}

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
