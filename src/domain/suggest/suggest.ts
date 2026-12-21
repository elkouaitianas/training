import { compile, plannedDurationMs } from '../compiler';
import { LIMITS } from '../model';
import type { Catalog, Category, Workout } from '../model';

/** Tolleranza di REQ-SUG-01: ± 2 minuti. */
const TOLERANCE_MS = 2 * 60_000;
/** Fattori da 0.1 a 5 con passo 0.05, espressi in ventesimi (2..100) per evitare errori in virgola mobile. */
const FACTOR_FIRST = 2;
const FACTOR_LAST = 100;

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
 * Propone il workout pronto con la durata più vicina ai minuti richiesti,
 * adattando i giri dei blocchi (REQ-SUG-01). Funzione pura: non modifica gli argomenti.
 * `minutes` non intero o <= 0, oppure nessun workout della categoria: `null`.
 */
export function suggest(
  minutes: number,
  workouts: readonly Workout[],
  catalog: Catalog,
  category?: Category,
): Suggestion | null {
  if (!Number.isInteger(minutes) || minutes <= 0) return null;
  const targetMs = minutes * 60_000;
  const candidates =
    category === undefined ? workouts : workouts.filter((w) => w.categories.includes(category));

  let best: {
    base: Workout;
    rounds: number[];
    plannedMs: number;
    dist: number;
    gap: number;
  } | null = null;

  for (const base of candidates) {
    const original = base.blocks.map((b) => b.rounds);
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
    for (const rounds of variants) {
      const plannedMs = plannedDurationMs(compile(withRounds(base, rounds), catalog));
      const dist = Math.abs(plannedMs - targetMs);
      let gap = 0;
      for (const [i, r] of rounds.entries()) gap += Math.abs(r - (original[i] ?? r));
      // Strettamente migliore: a parità vince il giro più vicino, poi l'ordine nell'elenco.
      if (best === null || dist < best.dist || (dist === best.dist && gap < best.gap)) {
        best = { base, rounds, plannedMs, dist, gap };
      }
    }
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
