// Solo per i test: un corpo in 3D visto in prospettiva da un telefono a terra.
import type { Point, Size } from './pose';

export const SIZE: Size = { w: 1280, h: 720 };
/** Telefono a terra, in orizzontale, inclinato di 10° verso l'alto. */
const CAMERA_HEIGHT = 0.08;
const TILT = (10 * Math.PI) / 180;
const FOCAL = 650;

/** Nel piano della persona: in avanti e in alto, in stature. */
export type P = readonly [f: number, y: number];

export interface Posture {
  hip: P;
  shoulder: P;
  /** Caviglie e polsi: sinistro, destro. */
  feet: readonly [P, P];
  hands: readonly [P, P];
  /** Spostamento sul pavimento rispetto al punto di partenza, in metri (a destra, lontano). */
  at?: readonly [number, number];
}

export interface Scene {
  /** Statura in metri, distanza dal telefono e rotazione: 0 = di fronte, 90 = di lato. */
  height?: number;
  distance?: number;
  yaw?: number;
}

const HIP = 0.53;
const ANKLE = 0.045;
const TORSO = 0.29;
const THIGH = 0.245;
const SHANK = 0.24;
const UPPER = 0.17;
const FORE = 0.16;

/** Il punto a distanza `l` dall'anca e dalle spalle. */
export const lean = (hip: P, degrees: number): P => {
  const a = (degrees * Math.PI) / 180;
  return [hip[0] + TORSO * Math.sin(a), hip[1] + TORSO * Math.cos(a)];
};

/** Ginocchio o gomito: nel piano, piegato verso `bend`. */
function joint(a: P, b: P, la: number, lb: number, bend: P): P {
  const [df, dy] = [b[0] - a[0], b[1] - a[1]];
  const d = Math.min(Math.hypot(df, dy), (la + lb) * 0.999) || 1e-6;
  const along = (la * la - lb * lb + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, la * la - along * along));
  const [uf, uy] = [df / Math.hypot(df, dy), dy / Math.hypot(df, dy)];
  const side = -uy * bend[0] + uf * bend[1] >= 0 ? 1 : -1;
  return [a[0] + uf * along - side * uy * out, a[1] + uy * along + side * uf * out];
}

/** I 33 punti; quelli del lato lontano e coperto sono poco visibili. */
export function view(
  posture: Posture,
  { height = 1.72, distance = 2.8, yaw = 90 }: Scene = {},
  floor = false,
): Point[] {
  const psi = (yaw * Math.PI) / 180;
  const points: Point[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0 }));
  const depth: number[] = Array.from({ length: 33 }, () => 0);
  const [dx, dz] = posture.at ?? [0, 0];
  const put = (i: number, [f, y]: P, r: number) => {
    const [m, side] = [f * height, r * height];
    const x = dx + m * Math.sin(psi) - side * Math.cos(psi);
    const z = distance + dz - m * Math.cos(psi) - side * Math.sin(psi);
    const up = y * height - CAMERA_HEIGHT;
    const yc = up * Math.cos(TILT) - z * Math.sin(TILT);
    const zc = z * Math.cos(TILT) + up * Math.sin(TILT);
    depth[i] = zc;
    points[i] = {
      x: 0.5 + (FOCAL * x) / zc / SIZE.w,
      y: 0.5 - (FOCAL * yc) / zc / SIZE.h,
      v: 0.95,
    };
  };
  const { hip, shoulder } = posture;
  // Testa: oltre le spalle, lungo il busto.
  const head: P = [
    shoulder[0] + (shoulder[0] - hip[0]) * 0.45,
    shoulder[1] + (shoulder[1] - hip[1]) * 0.45,
  ];
  put(0, head, 0);
  [-1, 1].forEach((side, i) => {
    const foot = posture.feet[i]!;
    const hand = posture.hands[i]!;
    put(11 + i, shoulder, side * 0.11);
    put(13 + i, joint(shoulder, hand, UPPER, FORE, floor ? [0, 1] : [-1, 0]), side * 0.13);
    put(15 + i, hand, side * 0.13);
    put(23 + i, hip, side * 0.055);
    put(25 + i, joint(hip, foot, THIGH, SHANK, floor ? [0, 1] : [1, 0]), side * 0.075);
    put(27 + i, foot, side * 0.085);
  });
  for (const i of [11, 13, 15, 23, 25, 27]) {
    for (const [a, b] of [
      [i, i + 1],
      [i + 1, i],
    ] as const) {
      if (depth[a]! > depth[b]! + 0.12) points[a] = { ...points[a]!, v: 0.4 };
    }
  }
  return points;
}

const mixP = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export function mix(a: Posture, b: Posture, t: number): Posture {
  return {
    hip: mixP(a.hip, b.hip, t),
    shoulder: mixP(a.shoulder, b.shoulder, t),
    feet: [mixP(a.feet[0], b.feet[0], t), mixP(a.feet[1], b.feet[1], t)],
    hands: [mixP(a.hands[0], b.hands[0], t), mixP(a.hands[1], b.hands[1], t)],
    at: mixP(a.at ?? [0, 0], b.at ?? [0, 0], t),
  };
}

/** Passo di un movimento: dove arrivare e in quanti secondi (0 = subito). */
export type Step = readonly [Posture, number];

/** Le posture a `fps` analisi al secondo, con partenza e arrivo dolci. */
export function play(start: Posture, steps: readonly Step[], fps = 15): Posture[] {
  const out = [start];
  let from = start;
  for (const [to, seconds] of steps) {
    const n = Math.max(1, Math.round(seconds * fps));
    for (let i = 1; i <= n; i++) out.push(mix(from, to, (1 - Math.cos((Math.PI * i) / n)) / 2));
    from = to;
  }
  return out;
}

export interface Noise {
  pixels?: number;
  /** Probabilità che un punto si perda in un fotogramma. */
  lost?: number;
  /** Probabilità che le gambe o le braccia si scambino. */
  swap?: number;
}

export function noisy(frames: Point[][], { pixels = 3, lost = 0.01, swap = 0.05 }: Noise = {}) {
  let seed = 11;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  return frames.map((frame) => {
    const f = frame.map((p) => ({
      x: p.x + ((random() - 0.5) * 2 * pixels) / SIZE.w,
      y: p.y + ((random() - 0.5) * 2 * pixels) / SIZE.h,
      v: random() < lost ? 0.2 : p.v,
    }));
    for (const i of [15, 27]) {
      if (random() < swap) {
        const chain = i === 27 ? [25, 27] : [13, 15];
        for (const j of chain) [f[j], f[j + 1]] = [f[j + 1]!, f[j]!];
      }
    }
    return f;
  });
}

// Posture di base, in stature.
const FEET: Posture['feet'] = [
  [0, ANKLE],
  [0, ANKLE],
];
const both = (p: P): [P, P] => [p, p];

/** In piedi, braccia lungo il corpo. */
export const STAND: Posture = {
  hip: [0, HIP],
  shoulder: [0, HIP + TORSO],
  feet: FEET,
  hands: both([0.02, 0.5]),
};

/** Squat: `d` = 1 con le cosce parallele. Braccia avanti, o lungo il corpo. */
export function squat(d: number, arms: 'avanti' | 'giu' = 'avanti'): Posture {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const hip: P = [
    SHANK * Math.sin(rad(32 * d)) - THIGH * Math.sin(rad(90 * d)),
    ANKLE + SHANK * Math.cos(rad(32 * d)) + THIGH * Math.cos(rad(90 * d)),
  ];
  const shoulder = lean(hip, 45 * d);
  const hand: P =
    arms === 'giu'
      ? [shoulder[0] + 0.02, shoulder[1] - 0.32]
      : [shoulder[0] + 0.3 * d + 0.02, shoulder[1] - 0.32 * (1 - d)];
  return { hip, shoulder, feet: FEET, hands: both(hand) };
}

/** Affondo sul posto: piede sinistro avanti, destro indietro sulla punta. */
export function lunge(d: number): Posture {
  const hip: P = [0, 0.51 - 0.22 * d];
  return {
    hip,
    shoulder: lean(hip, 5 * d),
    feet: [
      [0.19, ANKLE],
      [-0.19, ANKLE + 0.05],
    ],
    hands: both([0.02, hip[1]]),
  };
}

/** Piegato in avanti a gambe quasi tese, con le mani a `y` da terra. */
export function bend(y = 0.05): Posture {
  const hip: P = [-0.09, 0.5];
  return { hip, shoulder: lean(hip, 100), feet: FEET, hands: both([0.15, y]) };
}

/** Accovacciato con le mani a terra. */
export const PICK: Posture = { ...squat(0.95), hands: both([0.16, 0.04]) };
/** Seduto su una sedia. */
export const CHAIR: Posture = {
  hip: [-0.2, 0.28],
  shoulder: lean([-0.2, 0.28], 10),
  feet: FEET,
  hands: both([-0.05, 0.3]),
};
/** Seduto per terra, a gambe piegate. */
export const SIT: Posture = {
  hip: [-0.25, 0.07],
  shoulder: lean([-0.25, 0.07], 10),
  feet: FEET,
  hands: both([-0.3, 0.03]),
};
/** Sdraiato sulla schiena: `up` = 0 bacino a terra, 1 ponte. Testa indietro. */
export function supine(up: number, knees = 1): Posture {
  const foot: P = knees ? [0, ANKLE] : [0.14, ANKLE];
  const shoulder: P = [-0.58, 0.065];
  const hip: P = [-0.3 + 0.01 * up, 0.065 + 0.165 * up];
  return { hip, shoulder, feet: both(foot), hands: both([-0.28, 0.03]) };
}
/** In appoggio: `d` = 1 con le spalle a 0,17 stature da terra. Testa in avanti. */
export function pushup(d: number): Posture {
  const y = 0.34 - 0.2 * d;
  const feet: P = [-0.82, ANKLE];
  return {
    shoulder: [0, y],
    hip: [-0.28, ANKLE + (y - ANKLE) * 0.65],
    feet: both(feet),
    hands: both([0, 0.03]),
  };
}
