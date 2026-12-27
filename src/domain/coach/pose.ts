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

export type View = 'auto' | 'lato' | 'diagonale' | 'fronte';

export interface Exercise {
  /** Flessioni di fronte: segnale e soglie sono un rapporto ×100, non gradi. */
  front?: true;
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

/**
 * Flessioni con la testa verso il telefono, a terra. Il segnale è l'altezza delle spalle
 * sopra le mani divisa per la larghezza delle spalle, ×100: circa 140 a braccia tese
 * (braccio 55 cm, spalle 38 cm), 120 con le mani larghe, sotto 90 con le spalle a 33 cm da
 * terra, cioè con il braccio circa parallelo al pavimento (di lato il gomito è a 75°).
 */
const FRONT: Exercise = {
  ...exerciseById('flessioni'),
  front: true,
  hint: 'Telefono in orizzontale, per terra e quasi dritto, a 2–2,5 m. Testa verso il telefono.',
  need: ['spalla', 'polso'],
  thresholds: { lo: 90, hi: 105 },
};

/** La vista "di fronte" esiste solo per le flessioni. */
export const exerciseFor = (id: string, view: View): Exercise =>
  id === 'flessioni' && view === 'fronte' ? FRONT : exerciseById(id);

/** Soglia o segnale da mostrare. */
export const format = (value: number, front?: boolean): string =>
  front ? (value / 100).toFixed(2).replace('.', ',') : `${Math.round(value)}°`;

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

/** Perché un fotogramma non si usa. */
export type Skip = 'nessuno' | 'punti' | 'scheletro' | 'postura' | 'vista';

export interface Measure {
  /** I punti necessari si vedono. */
  visible: boolean;
  /** L'angolo dell'esercizio (di fronte: il rapporto ×100), o `null` se non si può usare. */
  angle: number | null;
  skip?: Skip;
  /** Con `skip: 'punti'`: la parte che manca. */
  missing?: string;
  /** Di fronte: le mani devono restare ferme. */
  hands?: Hands;
  /** Plank: il corpo è appoggiato sulle braccia e in linea orizzontale. */
  supported: boolean;
  /** Squat e affondi: altezza del bacino nell'immagine e lunghezza del busto, in pixel. */
  hip?: Hip;
}

export interface Hands {
  /** Polsi in pixel: x e y del sinistro, poi del destro. */
  at: readonly number[];
  /** Larghezza delle spalle, in pixel. */
  scale: number;
}

export interface Hip {
  /** Cresce verso il basso. */
  y: number;
  torso: number;
}

/** I punti necessari che si vedono: di fronte servono i due lati, altrimenti il migliore. */
export function needed(frame: readonly Point[], exercise: Exercise) {
  const at = visibleSide(frame, exercise.need);
  const points = exercise.need.flatMap((joint) =>
    (exercise.front ? JOINTS[joint].map((i) => frame[i]!) : [at(joint)]).map(
      (point) => [joint, point] as const,
    ),
  );
  const lost = points.filter(([, p]) => p.v < MIN_VISIBILITY || !inside(p)).map(([joint]) => joint);
  return {
    at,
    points: points.map(([, p]) => p),
    missing: PARTS.find(([joint]) => lost.includes(joint))?.[1],
  };
}

/** Di fronte: larghezza delle spalle, e se la persona è invece girata di lato. */
function shoulders(points: readonly Point[], size: Size) {
  const [l, r] = JOINTS.spalla.map((i) => points[i]!) as [Point, Point];
  const width = distance(l, r, size);
  const upper = [0, 1].flatMap((side) => {
    const elbow = points[JOINTS.gomito[side]!]!;
    return elbow.v < MIN_VISIBILITY ? [] : [distance(points[JOINTS.spalla[side]!]!, elbow, size)];
  });
  // Il braccio più corto: un gomito sbagliato non deve far sembrare di lato.
  return {
    l,
    r,
    width,
    sideways: width === 0 || width < 0.5 * (upper.length ? Math.min(...upper) : 0),
  };
}

/**
 * Come `plausible`, ma di fronte: le anche "nel petto" qui sono normali e il metro è la
 * larghezza delle spalle. Chi è di lato non è uno scheletro assurdo.
 */
function plausibleFront(points: readonly Point[], size: Size): boolean {
  const { l, r, width, sideways } = shoulders(points, size);
  if (sideways) return width > 0;
  for (const side of [0, 1] as const) {
    const arm = [JOINTS.spalla[side], JOINTS.gomito[side], JOINTS.polso[side]];
    const [a, b, c] = arm.map((i) => points[i]!) as [Point, Point, Point];
    for (const [p, q] of [
      [a, b],
      [b, c],
    ] as const) {
      if (Math.min(p.v, q.v) >= MIN_VISIBILITY && distance(p, q, size) > 1.8 * width) return false;
    }
  }
  const nose = points[NOSE]!;
  const neck = { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2, v: 1 };
  return nose.v < MIN_VISIBILITY || distance(nose, neck, size) <= 1.5 * width;
}

export const isPlausible = (points: readonly Point[], exercise: Exercise, size: Size): boolean =>
  (exercise.front ? plausibleFront : plausible)(points, size);

/** Flessioni di fronte. Anche, ginocchia e caviglie sono nascoste: non si usano. */
function measureFront(frame: readonly Point[], size: Size): Measure {
  const { l, r, width, sideways } = shoulders(frame, size);
  const [a, b] = JOINTS.polso.map((i) => frame[i]!) as [Point, Point];
  const ratio = width ? (100 * ((a.y + b.y - l.y - r.y) / 2) * size.h) / width : 0;
  // Spalle e mani circa alla stessa altezza tra loro, mani non sopra le spalle.
  const posture =
    !sideways &&
    Math.abs(l.y - r.y) * size.h <= 0.5 * width &&
    Math.abs(a.y - b.y) * size.h <= 0.6 * width &&
    ratio >= -20;
  if (!posture) {
    return { visible: true, angle: null, supported: false, skip: 'postura' };
  }
  return {
    visible: true,
    angle: ratio,
    supported: false,
    hands: { at: [a.x * size.w, a.y * size.h, b.x * size.w, b.y * size.h], scale: width },
  };
}

export function measure(frame: Frame, exercise: Exercise, size: Size): Measure {
  const none = { visible: false, angle: null, supported: false };
  if (!frame) return { ...none, skip: 'nessuno' };
  const { at, missing } = needed(frame, exercise);
  if (missing) return { ...none, skip: 'punti', missing };
  if (!isPlausible(frame, exercise, size)) return { ...none, visible: true, skip: 'scheletro' };
  if (exercise.front) return measureFront(frame, size);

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
    ...(!posture && { skip: 'postura' }),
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
  // Con i piedi fuori campo il modello li mette spesso dentro l'immagine, ma poco visibili.
  const { points, missing } = needed(frame, exercise);
  if (missing) return `Allontanati: non vedo ${missing}.`;
  if (!isPlausible(frame, exercise, size)) return 'Resta fermo, ti sto cercando.';
  if (exercise.front) {
    // A 3 m le spalle occupano circa l'8% della larghezza.
    return shoulders(frame, size).width < 0.06 * size.w ? 'Avvicinati.' : FRAMING_OK;
  }
  const span = (values: number[]) => Math.max(...values) - Math.min(...values);
  const extent = Math.max(span(points.map((p) => p.x)), span(points.map((p) => p.y)));
  return extent < 0.2 ? 'Avvicinati.' : FRAMING_OK;
}

/**
 * Come si vede la persona: le spalle larghe rispetto al busto sono di fronte, strette con il
 * busto orizzontale sono di lato. `null` se non è chiaro (diagonale, in piedi).
 */
export function position(frame: Frame, size: Size): 'fronte' | 'lato' | null {
  if (!frame) return null;
  const [ls, rs, lh, rh] = [...JOINTS.spalla, ...JOINTS.anca].map((i) => frame[i]!) as Point[];
  if (Math.min(ls!.v, rs!.v) < MIN_VISIBILITY) return null;
  const middle = (p: Point, q: Point) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, v: 1 });
  const [neck, pelvis] = [middle(ls!, rs!), middle(lh!, rh!)];
  const width = distance(ls!, rs!, size);
  const torso = distance(neck, pelvis, size);
  // In appoggio e di fronte il rapporto è almeno 1,3; in diagonale resta sotto 0,7.
  if (width > torso) return 'fronte';
  const flat = Math.abs(neck.y - pelvis.y) * size.h <= Math.abs(neck.x - pelvis.x) * size.w;
  return flat && width < 0.45 * torso ? 'lato' : null;
}

/** Avviso se la posizione vista non è la vista scelta. In diagonale non si avvisa. */
export function mismatch(view: View, seen: ReturnType<typeof position>): string {
  if (view === 'lato' && seen === 'fronte') return 'Sei di fronte, hai scelto Di lato.';
  if (view === 'fronte' && seen === 'lato') return 'Sei di lato, hai scelto Di fronte.';
  return '';
}
