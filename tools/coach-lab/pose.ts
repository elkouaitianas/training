// Esercizi e geometria dei punti di MediaPipe Pose. Funzioni pure, senza DOM.

/** Punto in coordinate dell'immagine (0…1) con la visibilità (0…1). */
export interface Point {
  x: number;
  y: number;
  v: number;
}
/** I 33 punti di una persona, o `null` se non c'è nessuno. */
export type Frame = readonly Point[] | null;

export interface Size {
  w: number;
  h: number;
}

/** Indici [sinistro, destro]. */
const JOINTS = {
  spalla: [11, 12],
  gomito: [13, 14],
  polso: [15, 16],
  anca: [23, 24],
  ginocchio: [25, 26],
  caviglia: [27, 28],
} as const;
type Joint = keyof typeof JOINTS;
const NOSE = 0;

export interface Thresholds {
  lo: number;
  hi: number;
}

export interface Exercise {
  id: 'squat' | 'flessioni' | 'ponte' | 'affondi' | 'plank';
  name: string;
  hint: string;
  /** Punti necessari, su un solo lato. */
  need: readonly Joint[];
  /** L'angolo seguito: il vertice è il punto di mezzo. */
  angle: readonly [Joint, Joint, Joint];
  /** Posizione del busto richiesta: evita di contare chi si alza o si sposta. */
  torso: 'vert' | 'oriz';
  /** Angolo a riposo: grande (`alto`) o piccolo (`basso`). */
  rest: 'alto' | 'basso';
  /** La ripetizione è finita solo se anche il bacino è risalito. */
  hip?: true;
  /** Soglie iniziali in gradi. Plank: `hi` è la linea minima del corpo. */
  thresholds: Thresholds;
}

const HINT_UP = 'Telefono in verticale, a 2–2,5 m.';
const HINT_FLOOR = 'Telefono in orizzontale, a 2–2,5 m.';

export const EXERCISES: readonly Exercise[] = [
  {
    id: 'squat',
    name: 'Squat',
    hint: HINT_UP,
    need: ['spalla', 'anca', 'ginocchio', 'caviglia'],
    angle: ['anca', 'ginocchio', 'caviglia'],
    torso: 'vert',
    rest: 'alto',
    hip: true,
    thresholds: { lo: 110, hi: 155 },
  },
  {
    id: 'flessioni',
    name: 'Flessioni',
    hint: HINT_FLOOR,
    need: ['spalla', 'gomito', 'polso', 'anca'],
    angle: ['spalla', 'gomito', 'polso'],
    torso: 'oriz',
    rest: 'alto',
    thresholds: { lo: 100, hi: 150 },
  },
  {
    id: 'ponte',
    name: 'Ponte glutei',
    hint: HINT_FLOOR,
    need: ['spalla', 'anca', 'ginocchio', 'caviglia'],
    angle: ['spalla', 'anca', 'ginocchio'],
    torso: 'oriz',
    rest: 'basso',
    thresholds: { lo: 140, hi: 160 },
  },
  {
    id: 'affondi',
    name: 'Affondi',
    hint: HINT_UP,
    need: ['spalla', 'anca', 'ginocchio', 'caviglia'],
    angle: ['anca', 'ginocchio', 'caviglia'],
    torso: 'vert',
    rest: 'alto',
    hip: true,
    thresholds: { lo: 110, hi: 155 },
  },
  {
    id: 'plank',
    name: 'Plank',
    hint: HINT_FLOOR,
    need: ['spalla', 'gomito', 'anca', 'caviglia'],
    angle: ['spalla', 'anca', 'caviglia'],
    torso: 'oriz',
    rest: 'alto',
    thresholds: { lo: 150, hi: 160 },
  },
];

export const exerciseById = (id: string): Exercise =>
  EXERCISES.find((e) => e.id === id) ?? EXERCISES[0]!;

const MIN_VISIBILITY = 0.5;

const distance = (a: Point, b: Point, size: Size): number =>
  Math.hypot((a.x - b.x) * size.w, (a.y - b.y) * size.h);

/** Angolo in `b` tra `a` e `c`, in gradi (0…180), sull'immagine. */
export function angle(a: Point, b: Point, c: Point, size: Size): number {
  const u = [(a.x - b.x) * size.w, (a.y - b.y) * size.h] as const;
  const v = [(c.x - b.x) * size.w, (c.y - b.y) * size.h] as const;
  const norm = Math.hypot(...u) * Math.hypot(...v) || 1;
  const cos = (u[0] * v[0] + u[1] * v[1]) / norm;
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

/** I punti del lato più visibile, per nome. */
function visibleSide(points: readonly Point[], joints: readonly Joint[]) {
  const score = (side: 0 | 1) => joints.reduce((sum, j) => sum + points[JOINTS[j][side]]!.v, 0);
  const side = score(0) >= score(1) ? 0 : 1;
  return (joint: Joint): Point => points[JOINTS[joint][side]]!;
}

const inside = (p: Point): boolean => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;

/**
 * Falso se lo scheletro non può essere di una persona: arti molto più lunghi del busto, o
 * testa lontana dalle spalle o più vicina ai piedi (inseguimento incastrato).
 */
export function plausible(points: readonly Point[], size: Size): boolean {
  const at = visibleSide(points, ['spalla', 'anca', 'ginocchio']);
  const torso = distance(at('spalla'), at('anca'), size);
  if (torso === 0) return false;
  const limbs: [Joint, Joint, number][] = [
    ['anca', 'ginocchio', 1.8],
    ['ginocchio', 'caviglia', 1.8],
    ['spalla', 'gomito', 1.4],
    ['gomito', 'polso', 1.4],
  ];
  for (const [a, b, max] of limbs) {
    const [p, q] = [at(a), at(b)];
    if (Math.min(p.v, q.v) >= MIN_VISIBILITY && distance(p, q, size) > max * torso) return false;
  }
  const nose = points[NOSE]!;
  if (nose.v < MIN_VISIBILITY) return true;
  const neck = distance(nose, at('spalla'), size);
  const foot = at('caviglia');
  if (neck > 1.1 * torso) return false;
  return foot.v < MIN_VISIBILITY || neck <= distance(nose, foot, size);
}

export interface Measure {
  /** I punti necessari si vedono. */
  visible: boolean;
  /** L'angolo dell'esercizio, o `null` se non si può usare il fotogramma. */
  angle: number | null;
  /** Plank: il corpo è appoggiato sulle braccia e in linea orizzontale. */
  supported: boolean;
  /** Squat e affondi: altezza del bacino nell'immagine e lunghezza del busto, in pixel. */
  hip?: Hip;
}

export interface Hip {
  /** Cresce verso il basso. */
  y: number;
  torso: number;
}

export function measure(frame: Frame, exercise: Exercise, size: Size): Measure {
  const none = { visible: false, angle: null, supported: false };
  if (!frame) return none;
  const at = visibleSide(frame, exercise.need);
  if (!exercise.need.every((j) => at(j).v >= MIN_VISIBILITY && inside(at(j)))) return none;
  if (!plausible(frame, size)) return { ...none, visible: true };

  const shoulder = at('spalla');
  const hip = at('anca');
  // Inclinazione del busto: 0 = orizzontale, 90 = verticale.
  const lean =
    (Math.atan2(Math.abs(shoulder.y - hip.y) * size.h, Math.abs(shoulder.x - hip.x) * size.w) *
      180) /
    Math.PI;
  const posture = exercise.torso === 'vert' ? lean >= 30 : lean <= 50;
  const [a, b, c] = exercise.angle;
  // Spalle ben sopra i gomiti: chi è sdraiato a terra non sta facendo il plank.
  const supported =
    exercise.id === 'plank' &&
    posture &&
    (at('gomito').y - shoulder.y) * size.h > 0.5 * distance(shoulder, at('gomito'), size);
  return {
    visible: true,
    angle: posture ? angle(at(a), at(b), at(c), size) : null,
    supported,
    ...(exercise.hip && { hip: { y: hip.y * size.h, torso: distance(shoulder, hip, size) } }),
  };
}

/** Le parti del corpo, dalla più utile da nominare. */
const PARTS: readonly (readonly [Joint, string])[] = [
  ['caviglia', 'i piedi'],
  ['polso', 'le mani'],
  ['ginocchio', 'le ginocchia'],
  ['gomito', 'i gomiti'],
  ['spalla', 'le spalle'],
  ['anca', 'il bacino'],
];

export const FRAMING_OK = 'Così va bene, resta fermo.';

/** Che cosa dire prima di partire. "Non ti vedo" solo quando non c'è nessuno. */
export function framing(frame: Frame, exercise: Exercise, size: Size): string {
  if (!frame) return 'Non ti vedo';
  const at = visibleSide(frame, exercise.need);
  // Con i piedi fuori campo il modello li mette spesso dentro l'immagine, ma poco visibili.
  const missing = PARTS.find(
    ([joint]) =>
      exercise.need.includes(joint) && (at(joint).v < MIN_VISIBILITY || !inside(at(joint))),
  );
  if (missing) return `Allontanati: non vedo ${missing[1]}.`;
  if (!plausible(frame, size)) return 'Resta fermo, ti sto cercando.';
  const points = exercise.need.map(at);
  const span = (values: number[]) => Math.max(...values) - Math.min(...values);
  const extent = Math.max(span(points.map((p) => p.x)), span(points.map((p) => p.y)));
  return extent < 0.2 ? 'Avvicinati.' : FRAMING_OK;
}
