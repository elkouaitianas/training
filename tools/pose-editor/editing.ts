import type { AnimationClip, Exercise, LimbSpec, Pose, Vec2 } from '../../src/domain/model/types';
import { validateExercise } from '../../src/domain/model/validate';
import { RIG } from '../../src/animation/rig';
import { solveLimb } from '../../src/animation/ik';
import { skeleton } from '../../src/animation/pose';

export type Handle =
  | 'hip'
  | 'shoulder'
  | 'head'
  | 'elbowN'
  | 'wristN'
  | 'elbowF'
  | 'wristF'
  | 'kneeN'
  | 'ankleN'
  | 'kneeF'
  | 'ankleF'
  | 'toeN'
  | 'toeF';

export type LimbName = 'armN' | 'armF' | 'legN' | 'legF';

/** Maniglie dell'arto: radice (hip o shoulder), lunghezze delle ossa, bend predefinito. */
const LIMB_OF: Record<
  'elbowN' | 'wristN' | 'elbowF' | 'wristF' | 'kneeN' | 'ankleN' | 'kneeF' | 'ankleF',
  { limb: LimbName; part: 'joint' | 'end' }
> = {
  elbowN: { limb: 'armN', part: 'joint' },
  wristN: { limb: 'armN', part: 'end' },
  elbowF: { limb: 'armF', part: 'joint' },
  wristF: { limb: 'armF', part: 'end' },
  kneeN: { limb: 'legN', part: 'joint' },
  ankleN: { limb: 'legN', part: 'end' },
  kneeF: { limb: 'legF', part: 'joint' },
  ankleF: { limb: 'legF', part: 'end' },
};

const isArm = (limb: LimbName): boolean => limb === 'armN' || limb === 'armF';
const lengths = (limb: LimbName): [number, number] =>
  isArm(limb) ? [RIG.upperArm, RIG.forearm] : [RIG.thigh, RIG.shin];
/** Lato di piegamento predefinito: +1 per le gambe, −1 per le braccia. */
const defaultBend = (limb: LimbName): 1 | -1 => (isArm(limb) ? -1 : 1);
const rootOf = (p: Pose, limb: LimbName): Vec2 => (isArm(limb) ? skeleton(p).shoulder : p.hip);

const deg = (rad: number): number => (rad * 180) / Math.PI;
/** Angolo assoluto (gradi, 0 = destra, 90 = alto) della direzione da a verso b. */
const angleTo = (a: Vec2, b: Vec2): number => deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
/** Lo stesso angolo, ma rappresentato il più vicino possibile a `prev` (niente salti di 360°). */
const near = (prev: number, target: number): number =>
  prev + ((((target - prev + 180) % 360) + 360) % 360) - 180;
const cross = (a: Vec2, b: Vec2): number => a[0] * b[1] - a[1] * b[0];
const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];

/** Posizioni delle maniglie (dalla funzione `skeleton`). La testa è il centro del cerchio. */
export function handles(p: Pose): Record<Handle, Vec2> {
  const s = skeleton(p);
  return {
    hip: s.hip,
    shoulder: s.shoulder,
    head: s.headC,
    elbowN: s.elbowN,
    wristN: s.wristN,
    elbowF: s.elbowF,
    wristF: s.wristF,
    kneeN: s.kneeN,
    ankleN: s.ankleN,
    kneeF: s.kneeF,
    ankleF: s.ankleF,
    toeN: s.toeN,
    toeF: s.toeF,
  };
}

/**
 * Lato di piegamento (+1 antiorario, −1 orario) del giunto rispetto all'asse radice-estremità.
 * Arto teso (lato non ricavabile): bend predefinito dell'arto.
 */
function bendFromPoints(limb: LimbName, root: Vec2, joint: Vec2, end: Vec2): 1 | -1 {
  const c = cross(sub(end, root), sub(joint, root));
  return Math.abs(c) < 1e-9 ? defaultBend(limb) : c > 0 ? 1 : -1;
}

/** Angoli fk (primo e secondo osso) che riproducono la geometria data. */
function fkFromPoints(root: Vec2, joint: Vec2, end: Vec2, prev?: Vec2): Vec2 {
  const a = angleTo(root, joint);
  const b = angleTo(joint, end);
  return prev ? [near(prev[0], a), near(prev[1], b)] : [a, b];
}

function dragLimb(p: Pose, limb: LimbName, part: 'joint' | 'end', to: Vec2): Pose {
  const spec: LimbSpec = p[limb];
  const root = rootOf(p, limb);
  const [l1, l2] = lengths(limb);
  if ('ik' in spec) {
    if (part === 'end') return { ...p, [limb]: { ...spec, ik: [to[0], to[1]] } };
    // Gomito/ginocchio: il lato cambia se `to` sta dall'altra parte della linea radice-estremità.
    const [joint, end] = solveLimb(root, spec, l1, l2);
    const axis = sub(end, root);
    const side = cross(axis, sub(to, root));
    const current = cross(axis, sub(joint, root));
    if (side * current < 0) return { ...p, [limb]: { ...spec, bend: spec.bend === 1 ? -1 : 1 } };
    return p;
  }
  if (part === 'joint') {
    return { ...p, [limb]: { fk: [near(spec.fk[0], angleTo(root, to)), spec.fk[1]] } };
  }
  // Estremità di un arto fk: IK a 2 ossa verso `to`, poi si salvano gli angoli come fk.
  // Il bend è quello del lato attuale del giunto (default solo se l'arto è teso).
  const [curJoint, curEnd] = solveLimb(root, spec, l1, l2);
  const bend = bendFromPoints(limb, root, curJoint, curEnd);
  const [joint, end] = solveLimb(root, { ik: to, bend }, l1, l2);
  return { ...p, [limb]: { fk: fkFromPoints(root, joint, end, spec.fk) } };
}

/** Nuova posa con la maniglia `h` portata verso `to` (coordinate del mondo). Le lunghezze del rig non cambiano. */
export function dragHandle(p: Pose, h: Handle, to: Vec2): Pose {
  switch (h) {
    case 'hip':
      return { ...p, hip: [to[0], to[1]] };
    case 'shoulder':
      return { ...p, torso: near(p.torso, angleTo(p.hip, to)) };
    case 'head':
      return { ...p, head: near(p.head, angleTo(skeleton(p).shoulder, to)) };
    case 'toeN':
      return { ...p, footN: near(p.footN, angleTo(skeleton(p).ankleN, to)) };
    case 'toeF':
      return { ...p, footF: near(p.footF, angleTo(skeleton(p).ankleF, to)) };
    default: {
      const { limb, part } = LIMB_OF[h];
      return dragLimb(p, limb, part, to);
    }
  }
}

/** Cambia la modalità di un arto conservando la geometria attuale. */
export function setLimbMode(p: Pose, limb: LimbName, mode: 'ik' | 'fk'): Pose {
  const spec = p[limb];
  if (mode === 'ik' && 'ik' in spec) return p;
  if (mode === 'fk' && 'fk' in spec) return p;
  const root = rootOf(p, limb);
  const [l1, l2] = lengths(limb);
  const [joint, end] = solveLimb(root, spec, l1, l2);
  if (mode === 'fk') return { ...p, [limb]: { fk: fkFromPoints(root, joint, end) } };
  const bend = bendFromPoints(limb, root, joint, end);
  return { ...p, [limb]: { ik: end, bend } };
}

/** Come `setLimbMode`, ma su tutte le pose della clip (un arto non può mescolare ik e fk). */
export function setClipLimbMode(
  clip: AnimationClip,
  limb: LimbName,
  mode: 'ik' | 'fk',
): AnimationClip {
  const poses: Record<string, Pose> = {};
  for (const [name, pose] of Object.entries(clip.poses))
    poses[name] = setLimbMode(pose, limb, mode);
  return { ...clip, poses };
}

// ---------------------------------------------------------------- pose della clip

const uniqueName = (clip: AnimationClip, base: string): string => {
  if (!Object.hasOwn(clip.poses, base)) return base;
  let i = 2;
  while (Object.hasOwn(clip.poses, `${base}-${i}`)) i++;
  return `${base}-${i}`;
};

/** Aggiunge una posa copiando `from` (o la prima disponibile). Restituisce clip e nome nuovo. */
export function addPose(
  clip: AnimationClip,
  from: string | undefined,
): { clip: AnimationClip; name: string } {
  const src = (from !== undefined ? clip.poses[from] : undefined) ?? Object.values(clip.poses)[0];
  if (!src) throw new Error('Nessuna posa da copiare');
  const name = uniqueName(clip, from !== undefined ? `${from}-copia` : 'posa');
  return {
    clip: { ...clip, poses: { ...clip.poses, [name]: { ...src, label: `${src.label} (copia)` } } },
    name,
  };
}

/** Rinomina la chiave di una posa (aggiorna il ciclo). Nome vuoto o già usato: clip invariata. */
export function renamePose(clip: AnimationClip, from: string, to: string): AnimationClip {
  const next = to.trim();
  if (next === '' || next === from || !Object.hasOwn(clip.poses, from)) return clip;
  if (Object.hasOwn(clip.poses, next)) return clip;
  const poses: Record<string, Pose> = {};
  for (const [k, v] of Object.entries(clip.poses)) poses[k === from ? next : k] = v;
  return {
    ...clip,
    poses,
    cycle: clip.cycle.map((c) => (c.pose === from ? { ...c, pose: next } : c)),
  };
}

/** Elimina una posa e i passi del ciclo che la usano. */
export function deletePose(clip: AnimationClip, name: string): AnimationClip {
  const poses: Record<string, Pose> = {};
  for (const [k, v] of Object.entries(clip.poses)) if (k !== name) poses[k] = v;
  return { ...clip, poses, cycle: clip.cycle.filter((c) => c.pose !== name) };
}

// ---------------------------------------------------------------- validazione e JSON

const DUMMY_ID = 'editor';
const PREFIX = `esercizio "${DUMMY_ID}", animazione`;

/** Errori di `validateExercise` relativi alla sola animazione (messaggi in italiano). */
export function animationErrors(clip: unknown): string[] {
  const ex = {
    id: DUMMY_ID,
    name: 'Editor',
    spokenName: 'Editor',
    description: 'Editor',
    muscles: ['x'],
    instructions: ['x'],
    commonErrors: ['x'],
    level: 'principiante',
    equipment: 'nessuna',
    secondsPerRep: 3,
    animation: clip,
  } as unknown as Exercise;
  return validateExercise(ex).filter((e) => e.startsWith(PREFIX));
}

const round1 = (n: number): number => Math.round(n * 10) / 10 + 0; // + 0 evita -0
const round2 = (n: number): number => Math.round(n * 100) / 100 + 0;

/**
 * JSON formattato (2 spazi). Coordinate, angoli e `arc` sono arrotondati a 0,1;
 * `hold` a 0,01 (è un valore in [0, 1): a 0,1 perderebbe i valori usati dalle clip, es. 0,15)
 * e resta sotto 1.
 */
export function toClipJson(clip: AnimationClip): string {
  return JSON.stringify(
    clip,
    function (this: unknown, key: string, value: unknown) {
      if (typeof value !== 'number') return value;
      if (key === 'hold') return Math.min(0.99, round2(value));
      return round1(value);
    },
    2,
  );
}

/** Legge una clip da testo JSON. Se `errors` non è vuoto, `clip` è assente. */
export function parseClipJson(text: string): { clip?: AnimationClip; errors: string[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    const why = e instanceof Error ? e.message : String(e);
    return { errors: [`JSON non valido: ${why}`] };
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return {
      errors: ['La clip deve essere un oggetto JSON con poses, cycle, repsPerCycle, mat e focus'],
    };
  }
  const errors = animationErrors(data);
  if (errors.length > 0) return { errors };
  return { clip: data as AnimationClip, errors: [] };
}

// ---------------------------------------------------------------- clip di prova

/** Clip di esempio (squat semplificato, dal prototipo). */
export const SAMPLE_CLIP: AnimationClip = {
  poses: {
    up: {
      label: 'In piedi',
      hip: [-2, 90.8],
      torso: 89,
      head: 90,
      armN: { fk: [-92, -88] },
      armF: { fk: [-96, -92] },
      legN: { ik: [2, 5], bend: 1 },
      legF: { ik: [-1, 5], bend: 1 },
      footN: 0,
      footF: 0,
    },
    down: {
      label: 'Cosce parallele',
      hip: [-25, 51],
      torso: 50,
      head: 70,
      armN: { fk: [8, 6] },
      armF: { fk: [4, 2] },
      legN: { ik: [2, 5], bend: 1 },
      legF: { ik: [-1, 5], bend: 1 },
      footN: 0,
      footF: 0,
    },
  },
  cycle: [
    { pose: 'up', hold: 0.15 },
    { pose: 'down', hold: 0.12 },
  ],
  repsPerCycle: 1,
  mat: false,
  focus: ['thigh', 'shin'],
};
