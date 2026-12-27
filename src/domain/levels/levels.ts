import { LEVELS, LIMITS } from '../model';
import type { Catalog, Exercise, Level, Step, Workout } from '../model';

/** Livello generale e varianti scelte a mano, al massimo una per scala (REQ-LEV-01, REQ-LEV-02). */
export interface LevelChoice {
  level: Level;
  chosen: readonly string[];
}

const find = (catalog: Catalog, id: string): Exercise | undefined =>
  Object.hasOwn(catalog, id) ? catalog[id] : undefined;

/**
 * La scala di `id`, dal più facile al più difficile. Un id sconosciuto dà una scala vuota.
 * I legami verso esercizi assenti o già visti si ignorano.
 */
export function scaleOf(id: string, catalog: Catalog): readonly string[] {
  const start = find(catalog, id);
  if (!start) return [];
  const scale = [id];
  const walk = (link: 'easierId' | 'harderId', add: (next: string) => void): void => {
    let next = start[link];
    while (next !== undefined && !scale.includes(next)) {
      const exercise = find(catalog, next);
      if (!exercise) return;
      add(next);
      next = exercise[link];
    }
  };
  walk('easierId', (next) => scale.unshift(next));
  walk('harderId', (next) => scale.push(next));
  return scale;
}

/** La variante subito più facile, se esiste. */
export function easier(id: string, catalog: Catalog): string | undefined {
  const scale = scaleOf(id, catalog);
  return scale[scale.indexOf(id) - 1];
}

/** La variante subito più difficile, se esiste. */
export function harder(id: string, catalog: Catalog): string | undefined {
  const scale = scaleOf(id, catalog);
  return scale[scale.indexOf(id) + 1];
}

/** Nuovo elenco di scelte: `id` sostituisce la scelta della sua scala. Un id sconosciuto non entra. */
export function choose(chosen: readonly string[], id: string, catalog: Catalog): string[] {
  const scale = scaleOf(id, catalog);
  const others = chosen.filter((other) => !scale.includes(other));
  return scale.length === 0 ? others : [...others, id];
}

/** La variante scelta a mano nella scala (l'ultima, se più di una). */
const pickedIn = (scale: readonly string[], choice: LevelChoice): string | undefined =>
  [...choice.chosen].reverse().find((other) => scale.includes(other));

/**
 * Le varianti di `id` dalla più adatta alla meno adatta: la scelta (l'ultima, se più di una),
 * poi il livello dell'utente, poi i livelli sotto dal più alto; a parità di livello la più
 * vicina a `id`, poi la più facile. Per ultime le varianti sopra il livello, dalla più facile.
 */
function ranked(id: string, choice: LevelChoice, catalog: Catalog): string[] {
  const scale = scaleOf(id, catalog);
  const origin = scale.indexOf(id);
  const user = LEVELS.indexOf(choice.level);
  const picked = pickedIn(scale, choice);
  const key = (variant: string): [number, number, number] => {
    const at = scale.indexOf(variant);
    if (variant === picked) return [0, 0, 0];
    const below = user - LEVELS.indexOf((catalog[variant] as Exercise).level);
    // Sopra il livello: chiavi uguali, resta l'ordine della scala.
    return below >= 0 ? [1, below, Math.abs(at - origin)] : [2, 0, 0];
  };
  // L'ordinamento è stabile e la scala va dal facile al difficile: a parità vince la più facile.
  return [...scale].sort((a, b) => {
    const [x, y] = [key(a), key(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  });
}

/** La variante di `id` da usare. Un id sconosciuto resta com'è. */
export function resolveExercise(id: string, choice: LevelChoice, catalog: Catalog): string {
  return ranked(id, choice, catalog)[0] ?? id;
}

/**
 * Il passo con la nuova variante. Se la variante non ammette la misura del passo, o il passo è a
 * ripetizioni, la quantità conserva la durata (D-077): le ripetizioni seguono il ritmo della
 * variante, a cicli interi. Un passo a tempo che resta a tempo non cambia.
 */
function withVariant(step: Step, from: Exercise, to: Exercise): Step {
  const exerciseId = to.id;
  const kind = to.measure ?? step.kind;
  if (step.kind === 'time' && kind === 'time') return { ...step, exerciseId };
  // In millisecondi interi: niente errori di virgola mobile.
  const ms =
    step.kind === 'reps' ? step.reps * Math.round(from.secondsPerRep * 1000) : step.seconds * 1000;
  if (kind === 'time') {
    const seconds = Math.max(Math.round(ms / 5000) * 5, 10);
    return { kind, exerciseId, seconds: Math.min(seconds, LIMITS.seconds.max) };
  }
  const unit = to.animation.repsPerCycle;
  const reps = Math.round(ms / (Math.round(to.secondsPerRep * 1000) * unit)) * unit;
  return { kind, exerciseId, reps: Math.min(Math.max(reps, unit), LIMITS.reps.max) };
}

/** Solo la scelta a mano, se c'è: il livello non conta (D-095). */
function kept(id: string, choice: LevelChoice, catalog: Catalog): string[] {
  const picked = pickedIn(scaleOf(id, catalog), choice);
  return picked === undefined ? [id] : [picked, id];
}

/**
 * Adatta un blocco. Passi con lo stesso esercizio restano uguali tra loro; esercizi diversi
 * restano diversi: una variante è occupata se già assegnata o se è l'originale di un passo
 * ancora da adattare. L'originale del passo è sempre libero, quindi c'è sempre un risultato.
 */
function adaptSteps(
  steps: readonly Step[],
  choice: LevelChoice,
  catalog: Catalog,
  candidates: typeof ranked,
): Step[] {
  const pending = new Set(steps.map((s) => s.exerciseId));
  const assigned = new Map<string, string>();
  return steps.map((step) => {
    const id = step.exerciseId;
    const from = find(catalog, id);
    if (!from) return { ...step };
    pending.delete(id);
    let variant = assigned.get(id);
    if (variant === undefined) {
      const used = new Set([...pending, ...assigned.values()]);
      variant = candidates(id, choice, catalog).find((v) => !used.has(v)) as string;
      assigned.set(id, variant);
    }
    return variant === id ? { ...step } : withVariant(step, from, catalog[variant] as Exercise);
  });
}

/**
 * Copia del workout adattata al livello e alle scelte (REQ-LEV-01, REQ-LEV-02); con
 * `keepsExercises` solo alle scelte (D-095). Se una variante richiede il tappetino, lo richiede
 * anche la copia. L'originale non cambia.
 */
export function adaptWorkout(workout: Workout, choice: LevelChoice, catalog: Catalog): Workout {
  const blocks = workout.blocks.map((block) => ({
    ...block,
    steps: adaptSteps(block.steps, choice, catalog, workout.keepsExercises ? kept : ranked),
  }));
  const mat = blocks.some((b) =>
    b.steps.some((s) => find(catalog, s.exerciseId)?.equipment === 'tappetino'),
  );
  return {
    ...workout,
    categories: [...workout.categories],
    equipment: mat ? 'tappetino' : workout.equipment,
    blocks,
  };
}
