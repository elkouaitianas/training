import { LIMITS } from './limits';
import type {
  AnimationClip,
  Catalog,
  Exercise,
  Level,
  LimbSpec,
  Pose,
  Vec2,
  Workout,
} from './types';

/** I livelli, dal più facile al più difficile. */
export const LEVELS: readonly Level[] = ['principiante', 'intermedio', 'avanzato'];
const CATEGORIES = ['full-body', 'parte-alta', 'parte-bassa', 'core', 'cardio', 'mobilita'];
const EQUIPMENT = ['nessuna', 'tappetino'];
const LIMBS = ['armN', 'armF', 'legN', 'legF'] as const;

type Range = { readonly min: number; readonly max: number };

const isBlank = (v: unknown): boolean => typeof v !== 'string' || v.trim() === '';
const isObj = (v: unknown): boolean => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Rappresentazione sicura di un valore qualunque nei messaggi (mai eccezioni). */
function show(v: unknown): string {
  if (typeof v === 'string') return v;
  try {
    return JSON.stringify(v) ?? typeof v;
  } catch {
    return '<valore non stampabile>';
  }
}

const hasKey = (obj: unknown, key: unknown): boolean =>
  isObj(obj) && typeof key === 'string' && Object.hasOwn(obj as object, key);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isVec = (v: unknown): boolean =>
  Array.isArray(v) && v.length === 2 && v.every((n) => isNum(n));

function checkInt(
  out: string[],
  where: string,
  field: string,
  value: unknown,
  range: Range,
  integer = true,
): void {
  if (!isNum(value)) {
    out.push(`${where}: ${field} non è un numero valido`);
  } else if (integer && !Number.isInteger(value)) {
    out.push(`${where}: ${field} deve essere un numero intero (valore ${value})`);
  } else if (value < range.min || value > range.max) {
    out.push(`${where}: ${field} fuori dai limiti ${range.min}–${range.max} (valore ${value})`);
  }
}

function checkList(out: string[], where: string, field: string, list: unknown): void {
  if (!Array.isArray(list) || list.length === 0) {
    out.push(`${where}: ${field} deve contenere almeno un elemento`);
  } else if (list.some(isBlank)) {
    out.push(`${where}: ${field} contiene voci vuote`);
  }
}

function limbMode(limb: LimbSpec | undefined): 'ik' | 'fk' | null {
  if (limb && typeof limb === 'object') {
    if ('ik' in limb) return 'ik';
    if ('fk' in limb) return 'fk';
  }
  return null;
}

function validatePose(out: string[], where: string, pose: Pose): void {
  if (!isObj(pose)) {
    out.push(`${where}: posa non valida`);
    return;
  }
  if (isBlank(pose.label)) out.push(`${where}: label vuoto`);
  if (!isVec(pose.hip)) out.push(`${where}: hip non valido (servono due numeri finiti)`);
  for (const f of ['torso', 'head', 'footN', 'footF'] as const) {
    if (!isNum(pose[f])) out.push(`${where}: ${f} non è un numero finito`);
  }
  if (pose.spine !== undefined && !isNum(pose.spine))
    out.push(`${where}: spine non è un numero finito`);
  for (const limb of LIMBS) {
    const spec = pose[limb];
    const mode = limbMode(spec);
    if (mode === 'ik' && 'ik' in spec) {
      if (!isVec(spec.ik)) out.push(`${where}: ${limb}.ik non valido (servono due numeri finiti)`);
      if (spec.bend !== 1 && spec.bend !== -1)
        out.push(`${where}: ${limb}.bend deve essere 1 oppure -1`);
      if (spec.arc !== undefined && !isNum(spec.arc))
        out.push(`${where}: ${limb}.arc non è un numero finito`);
      if (spec.arcX !== undefined && !(isNum(spec.arcX) && spec.arcX >= 0))
        out.push(`${where}: ${limb}.arcX deve essere un numero ≥ 0`);
    } else if (mode === 'fk' && 'fk' in spec) {
      if (!isVec(spec.fk)) out.push(`${where}: ${limb}.fk non valido (servono due numeri finiti)`);
    } else {
      out.push(`${where}: ${limb} mancante o senza ik/fk`);
    }
  }
}

const isSpan = ([from, to]: Vec2): boolean => from >= 0 && to <= 1 && from < to;

function validateMoves(out: string[], where: string, moves: unknown): void {
  if (!isObj(moves)) {
    out.push(`${where}: moves non valido`);
    return;
  }
  for (const [limb, span] of Object.entries(moves as Record<string, unknown>)) {
    if (!(LIMBS as readonly string[]).includes(limb)) {
      out.push(`${where}: moves.${limb} non è un arto`);
    } else if (!isVec(span) || !isSpan(span as Vec2)) {
      out.push(`${where}: moves.${limb} deve essere [inizio, fine] con 0 ≤ inizio < fine ≤ 1`);
    }
  }
}

function validateAnimation(out: string[], id: unknown, anim: AnimationClip): void {
  const base = `esercizio "${show(id)}", animazione`;
  if (!isObj(anim)) {
    out.push(`${base}: mancante`);
    return;
  }
  const poses: Record<string, Pose> = isObj(anim.poses) ? anim.poses : {};
  const names = Object.keys(poses);
  if (names.length < 2) out.push(`${base}: servono almeno 2 pose`);
  for (const n of names) validatePose(out, `${base}, posa "${n}"`, poses[n] as Pose);
  const cycle = Array.isArray(anim.cycle) ? anim.cycle : [];
  if (cycle.length < 2) out.push(`${base}: il ciclo deve avere almeno 2 passi`);
  cycle.forEach((c, i) => {
    const w = `${base}, ciclo passo ${i + 1}`;
    if (!isObj(c)) {
      out.push(`${w}: passo non valido`);
      return;
    }
    if (!hasKey(poses, c.pose)) out.push(`${w}: posa "${show(c.pose)}" inesistente`);
    if (!isNum(c.hold) || c.hold < 0 || c.hold >= 1) {
      out.push(`${w}: hold deve essere un numero in [0, 1) (valore ${show(c.hold)})`);
    }
    if (c.ease !== undefined && c.ease !== 'in' && c.ease !== 'out') {
      out.push(`${w}: ease deve essere "in" oppure "out" (valore ${show(c.ease)})`);
    }
    if (c.moves !== undefined) validateMoves(out, w, c.moves);
  });
  if (anim.repsPerCycle !== 1 && anim.repsPerCycle !== 2) {
    out.push(`${base}: repsPerCycle deve essere 1 oppure 2`);
  }
  if (typeof anim.mat !== 'boolean') out.push(`${base}: mat deve essere vero o falso`);
  if (!Array.isArray(anim.focus)) out.push(`${base}: focus deve essere un elenco`);
  else if (anim.focus.some(isBlank)) out.push(`${base}: focus contiene voci vuote o non testuali`);
  for (const limb of LIMBS) {
    const modes = new Set(names.map((n) => limbMode(poses[n]?.[limb])).filter((m) => m !== null));
    if (modes.size > 1) out.push(`${base}: ${limb} mescola ik e fk tra le pose`);
  }
}

/** Valida un esercizio (REQ-EX-01). Restituisce messaggi in italiano, vuoto se valido. */
export function validateExercise(ex: Exercise): string[] {
  if (!isObj(ex)) return ['esercizio: dati non validi'];
  const out: string[] = [];
  const where = `esercizio "${show(ex.id)}"`;
  if (isBlank(ex.id)) out.push('esercizio: id vuoto');
  for (const f of ['name', 'spokenName', 'description'] as const) {
    if (isBlank(ex[f])) out.push(`${where}: ${f} vuoto`);
  }
  checkList(out, where, 'muscles', ex.muscles);
  checkList(out, where, 'instructions', ex.instructions);
  checkList(out, where, 'commonErrors', ex.commonErrors);
  if (!LEVELS.includes(ex.level)) out.push(`${where}: level non valido`);
  if (!EQUIPMENT.includes(ex.equipment)) out.push(`${where}: equipment non valido`);
  checkInt(out, where, 'secondsPerRep', ex.secondsPerRep, LIMITS.secondsPerRep, false);
  if (ex.measure !== undefined && ex.measure !== 'reps' && ex.measure !== 'time') {
    out.push(`${where}: measure non valido (atteso "reps" o "time")`);
  }
  if (ex.easierId !== undefined && ex.easierId === ex.id) {
    out.push(`${where}: easierId non può coincidere con l'id stesso`);
  }
  if (ex.harderId !== undefined && ex.harderId === ex.id) {
    out.push(`${where}: harderId non può coincidere con l'id stesso`);
  }
  validateAnimation(out, ex.id, ex.animation);
  return out;
}

/** Valida un workout rispetto al catalogo (REQ-WK-01…04, REQ-WK-06). */
export function validateWorkout(w: Workout, catalog: Catalog): string[] {
  if (!isObj(w)) return ['workout: dati non validi'];
  const out: string[] = [];
  const where = `workout "${show(w.id)}"`;
  if (isBlank(w.id)) out.push('workout: id vuoto');
  for (const f of ['name', 'description'] as const) {
    if (isBlank(w[f])) out.push(`${where}: ${f} vuoto`);
  }
  if (!LEVELS.includes(w.level)) out.push(`${where}: level non valido`);
  if (!EQUIPMENT.includes(w.equipment)) out.push(`${where}: equipment non valido`);
  if (!Array.isArray(w.categories) || w.categories.length === 0) {
    out.push(`${where}: serve almeno una categoria`);
  } else {
    if (w.categories.some((c) => !CATEGORIES.includes(c)))
      out.push(`${where}: categoria non valida`);
    if (new Set(w.categories).size !== w.categories.length) {
      out.push(`${where}: categorie duplicate`);
    }
  }
  checkInt(out, where, 'countdownSec', w.countdownSec, LIMITS.countdownSec);
  checkInt(out, where, 'transitionSec', w.transitionSec, LIMITS.transitionSec);
  if (!Array.isArray(w.blocks) || w.blocks.length === 0) {
    out.push(`${where}: serve almeno un blocco`);
    return out;
  }
  w.blocks.forEach((b, bi) => {
    const bw = `${where}, blocco ${bi + 1}`;
    if (!isObj(b)) {
      out.push(`${bw}: blocco non valido`);
      return;
    }
    checkInt(out, bw, 'rounds', b.rounds, LIMITS.rounds);
    checkInt(out, bw, 'restBetweenStepsSec', b.restBetweenStepsSec, LIMITS.restBetweenStepsSec);
    checkInt(out, bw, 'restBetweenRoundsSec', b.restBetweenRoundsSec, LIMITS.restBetweenRoundsSec);
    if (!Array.isArray(b.steps) || b.steps.length === 0) {
      out.push(`${bw}: serve almeno un passo`);
      return;
    }
    b.steps.forEach((s, si) => {
      const sw = `${bw}, passo ${si + 1}`;
      if (!isObj(s)) {
        out.push(`${sw}: passo non valido`);
        return;
      }
      if (s.kind === 'reps') checkInt(out, sw, 'reps', s.reps, LIMITS.reps);
      else if (s.kind === 'time') checkInt(out, sw, 'seconds', s.seconds, LIMITS.seconds);
      else out.push(`${sw}: kind non valido (atteso "reps" o "time")`);
      const ex = hasKey(catalog, s.exerciseId) ? catalog[s.exerciseId] : undefined;
      if (!ex || !isObj(ex)) {
        out.push(`${sw}: esercizio "${show(s.exerciseId)}" non presente nel catalogo`);
      } else if (ex.equipment === 'tappetino' && w.equipment !== 'tappetino') {
        out.push(
          `${sw}: l'esercizio "${show(s.exerciseId)}" richiede il tappetino ma il workout ha attrezzatura "${show(w.equipment)}"`,
        );
      }
    });
  });
  return out;
}

/** Scale (REQ-LEV-02): legami reciproci, senza cicli, con il livello che non scende. */
function validateScales(out: string[], c: Catalog): void {
  const linked = (ref: unknown): Exercise | undefined => {
    const ex = hasKey(c, ref) ? c[ref as string] : undefined;
    return isObj(ex) ? ex : undefined;
  };
  const inCycle = new Set<Exercise>();
  for (const ex of Object.values(c)) {
    if (!isObj(ex)) continue;
    const where = `esercizio "${show(ex.id)}"`;
    for (const [f, back] of [
      ['easierId', 'harderId'],
      ['harderId', 'easierId'],
    ] as const) {
      const other = linked(ex[f]);
      if (other && other[back] !== ex.id) {
        out.push(`${where}: ${f} "${show(ex[f])}" non è ricambiato da ${back}`);
      }
    }
    const next = linked(ex.harderId);
    if (next && LEVELS.indexOf(next.level) < LEVELS.indexOf(ex.level)) {
      out.push(`${where}: il livello scende passando a "${show(ex.harderId)}"`);
    }
    const seen = new Set<Exercise>();
    let step = next;
    while (step && step !== ex && !seen.has(step)) {
      seen.add(step);
      step = linked(step.harderId);
    }
    if (step === ex && !inCycle.has(ex)) {
      out.push(`${where}: la scala forma un ciclo`);
      for (const member of seen) inCycle.add(member);
    }
  }
}

/** Valida il catalogo: ogni esercizio, chiavi coerenti, varianti e scale, nomi parlati. */
export function validateCatalog(c: Catalog): string[] {
  if (!isObj(c)) return ['catalogo: dati non validi'];
  const out: string[] = [];
  for (const [key, ex] of Object.entries(c)) {
    if (!isObj(ex)) {
      out.push(`catalogo: la voce "${key}" non è un esercizio valido`);
      continue;
    }
    if (ex.id !== key) {
      out.push(
        `catalogo: la chiave "${key}" non coincide con l'id dell'esercizio "${show(ex.id)}"`,
      );
    }
    out.push(...validateExercise(ex));
    for (const f of ['easierId', 'harderId'] as const) {
      const ref = ex[f];
      if (ref !== undefined && !hasKey(c, ref)) {
        out.push(`esercizio "${show(ex.id)}": ${f} "${show(ref)}" non presente nel catalogo`);
      }
    }
  }
  validateScales(out, c);
  return out;
}
