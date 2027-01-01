import { compile, plannedDurationMs } from '../compiler';
import { LIMITS } from '../model';
import type { Catalog, Category, Workout } from '../model';

/** Tolleranza di REQ-SUG-01: ± 2 minuti. */
const TOLERANCE_MS = 2 * 60_000;
/** Fattori da 0.1 a 5 con passo 0.05, espressi in ventesimi (2..100) per evitare errori in virgola mobile. */
const FACTOR_FIRST = 2;
const FACTOR_LAST = 100;
/** Giri per blocco preferiti (D-101). Chi ne ha di più in origine può tenerli. */
const ROUNDS_PREFERRED = 6;

/** Gruppi di preferenza: 0 entro la tolleranza con pochi giri, 1 entro la tolleranza, 2 gli altri. */
type Tier = 0 | 1 | 2;

interface Variant {
  base: Workout;
  rounds: number[];
  plannedMs: number;
  tier: Tier;
  dist: number;
  /** Somma delle differenze di giri dall'originale. */
  gap: number;
  /** Ultima volta che il workout è stato fatto; `-Infinity` se mai. */
  last: number;
}

/** Aggiunge una voce di storico alle ultime date per workout. Non modifica `map`. */
export function withDone(
  map: ReadonlyMap<string, number>,
  { workoutId, startedAt }: { workoutId: string; startedAt: number },
): ReadonlyMap<string, number> {
  return new Map(map).set(workoutId, Math.max(startedAt, map.get(workoutId) ?? startedAt));
}

/** L'ultima data di ogni workout nello storico (REQ-SUG-01). */
export const lastDoneOf = (
  entries: readonly { workoutId: string; startedAt: number }[],
): ReadonlyMap<string, number> => entries.reduce(withDone, new Map<string, number>());

/** La variante migliore di un solo workout: gruppo, poi durata, poi giri; a parità la prima. */
const betterVariant = (a: Variant, b: Variant) =>
  (a.tier - b.tier || a.dist - b.dist || a.gap - b.gap) < 0;

/**
 * Tra workout diversi. Entro la tolleranza vince il mai fatto o il meno recente, poi il più
 * vicino ai minuti, poi l'ordine. Fuori tolleranza lo storico non conta.
 */
function betterWorkout(a: Variant, b: Variant): boolean {
  if (a.tier !== b.tier) return a.tier < b.tier;
  if (a.tier === 2) return betterVariant(a, b);
  // Due `-Infinity` sono uguali: la sottrazione darebbe NaN.
  if (a.last !== b.last) return a.last < b.last;
  return a.dist < b.dist;
}

export interface Suggestion {
  /** Copia del workout con i giri adattati (stesso id). */
  workout: Workout;
  /** Il workout originale, non modificato. */
  base: Workout;
  plannedMs: number;
  /** plannedMs meno il tempo richiesto (negativo = più corto). */
  deltaMs: number;
  withinTolerance: boolean;
}

function withRounds(workout: Workout, rounds: readonly number[]): Workout {
  return {
    ...workout,
    blocks: workout.blocks.map((block, i) => ({
      ...block,
      steps: block.steps.map((s) => ({ ...s })),
      rounds: rounds[i] ?? block.rounds,
    })),
  };
}

/**
 * Propone un workout pronto adattando i giri dei blocchi (REQ-SUG-01, D-101).
 * Di ogni workout vale una sola variante; tra i workout decide anche `lastDone`, l'ultima data
 * di ciascuno. Funzione pura: non modifica gli argomenti.
 * `minutes` non intero o <= 0, oppure nessun workout della categoria: `null`.
 */
export function suggest(
  minutes: number,
  workouts: readonly Workout[],
  catalog: Catalog,
  category?: Category,
  lastDone: ReadonlyMap<string, number> = new Map(),
): Suggestion | null {
  if (!Number.isInteger(minutes) || minutes <= 0) return null;
  const targetMs = minutes * 60_000;
  const candidates =
    category === undefined ? workouts : workouts.filter((w) => w.categories.includes(category));

  let best: Variant | null = null;

  for (const base of candidates) {
    const original = base.blocks.map((b) => b.rounds);
    const last = lastDone.get(base.id) ?? -Infinity;
    const seen = new Set<string>();
    const variants: number[][] = [original];
    seen.add(original.join(','));
    for (let i = FACTOR_FIRST; i <= FACTOR_LAST; i++) {
      const rounds = original.map((r) =>
        Math.min(Math.max(Math.round((r * i) / 20), LIMITS.rounds.min), LIMITS.rounds.max),
      );
      const key = rounds.join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      variants.push(rounds);
    }
    let own: Variant | null = null;
    for (const rounds of variants) {
      const plannedMs = plannedDurationMs(compile(withRounds(base, rounds), catalog));
      const dist = Math.abs(plannedMs - targetMs);
      let gap = 0;
      let few = true;
      for (const [i, r] of rounds.entries()) {
        const from = original[i] ?? r;
        gap += Math.abs(r - from);
        few &&= r <= Math.max(ROUNDS_PREFERRED, from);
      }
      const tier: Tier = dist > TOLERANCE_MS ? 2 : few ? 0 : 1;
      const variant = { base, rounds, plannedMs, tier, dist, gap, last };
      if (own === null || betterVariant(variant, own)) own = variant;
    }
    if (best === null || betterWorkout(own!, best)) best = own;
  }

  if (best === null) return null;
  const deltaMs = best.plannedMs - targetMs;
  return {
    workout: withRounds(best.base, best.rounds),
    base: best.base,
    plannedMs: best.plannedMs,
    deltaMs,
    withinTolerance: Math.abs(deltaMs) <= TOLERANCE_MS,
  };
}
