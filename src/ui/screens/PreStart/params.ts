/* Modifiche ai parametri prima della partenza (REQ-PRE-03). Solo funzioni pure. */
import { LIMITS } from '../../../domain/model/limits';
import { validateWorkout } from '../../../domain/model/validate';
import type { Block, Catalog, Step, Workout } from '../../../domain/model/types';

export type BlockField = 'rounds' | 'restBetweenRoundsSec' | 'restBetweenStepsSec';

/** Senza `step`: un campo del blocco. Con `step`: ripetizioni o secondi di quel passo. */
export type Param = { block: number; field: BlockField } | { block: number; step: number };

/** Passo dei pulsanti "meno" e "più". */
const INCREMENT = {
  rounds: 1,
  reps: 1,
  seconds: 5,
  restBetweenRoundsSec: 5,
  restBetweenStepsSec: 5,
} as const;

export const targetOf = (step: Step): number => (step.kind === 'reps' ? step.reps : step.seconds);

function fieldOf(workout: Workout, param: Param): keyof typeof INCREMENT {
  if ('field' in param) return param.field;
  return workout.blocks[param.block]!.steps[param.step]!.kind === 'reps' ? 'reps' : 'seconds';
}

export function paramValue(workout: Workout, param: Param): number {
  const block = workout.blocks[param.block]!;
  return 'field' in param ? block[param.field] : targetOf(block.steps[param.step]!);
}

function withValue(block: Block, param: Param, value: number): Block {
  if ('field' in param) return { ...block, [param.field]: value };
  const steps = block.steps.map((step, i): Step => {
    if (i !== param.step) return step;
    return step.kind === 'reps' ? { ...step, reps: value } : { ...step, seconds: value };
  });
  return { ...block, steps };
}

/**
 * Copia del workout con il nuovo valore. L'originale non cambia. Se `validateWorkout`
 * rifiuta la copia (REQ-WK-04), restituisce il workout ricevuto.
 */
export function setParam(workout: Workout, catalog: Catalog, param: Param, value: number): Workout {
  const blocks = workout.blocks.map((block, i) =>
    i === param.block ? withValue(block, param, value) : block,
  );
  const edited = { ...workout, blocks };
  return validateWorkout(edited, catalog).length === 0 ? edited : workout;
}

/** Un tocco su "meno" o "più". Si ferma sul limite; lì restituisce il workout ricevuto. */
export function stepParam(
  workout: Workout,
  catalog: Catalog,
  param: Param,
  direction: -1 | 1,
): Workout {
  const field = fieldOf(workout, param);
  const { min, max } = LIMITS[field];
  const current = paramValue(workout, param);
  const next = Math.min(max, Math.max(min, current + direction * INCREMENT[field]));
  return next === current ? workout : setParam(workout, catalog, param, next);
}

type Timing = Pick<Block, BlockField>;
const TIMING: readonly BlockField[] = ['rounds', 'restBetweenRoundsSec', 'restBetweenStepsSec'];

/** Le modifiche fatte a mano, separate dal workout calcolato. */
export interface Edits {
  /** Giri e riposi cambiati, per indice di blocco: un campo mai toccato manca (D-096). */
  timing: Readonly<Record<number, Partial<Timing>>>;
  /** Passi con la quantità cambiata, per "blocco-passo-esercizio" (D-077). */
  amounts: Readonly<Record<string, Step>>;
}

const amountKey = (block: number, step: number, { exerciseId }: Step): string =>
  `${block}-${step}-${exerciseId}`;

export const NO_EDITS: Edits = { timing: {}, amounts: {} };

/**
 * Il workout con le modifiche. Una quantità vale solo per l'esercizio su cui è stata cambiata:
 * con un'altra variante torna buona quando torna l'esercizio.
 */
export function applyEdits(workout: Workout, { timing, amounts }: Edits): Workout {
  return {
    ...workout,
    blocks: workout.blocks.map((block, i) => ({
      ...block,
      ...timing[i],
      steps: block.steps.map((step, j) => amounts[amountKey(i, j, step)] ?? step),
    })),
  };
}

/** Le modifiche dopo il passaggio da `shown` a `next`. `computed` è il workout senza modifiche. */
export function recordEdits(edits: Edits, computed: Workout, shown: Workout, next: Workout): Edits {
  const timing: Record<number, Partial<Timing>> = { ...edits.timing };
  const amounts: Record<string, Step> = { ...edits.amounts };
  next.blocks.forEach((block, i) => {
    const changed = { ...timing[i] };
    for (const field of TIMING) {
      if (block[field] === shown.blocks[i]![field]) continue;
      // Tornato al valore calcolato: non è più una modifica.
      if (block[field] === computed.blocks[i]![field]) delete changed[field];
      else changed[field] = block[field];
    }
    timing[i] = changed;
    block.steps.forEach((step, j) => {
      if (targetOf(step) === targetOf(shown.blocks[i]!.steps[j]!)) return;
      const key = amountKey(i, j, step);
      // Tornata al valore calcolato: non è più una modifica.
      if (targetOf(step) === targetOf(computed.blocks[i]!.steps[j]!)) delete amounts[key];
      else amounts[key] = step;
    });
  });
  return { timing, amounts };
}

/**
 * Riassunto di giri e riposo per il pulsante che apre le righe (REQ-PRE-01). Conta solo i riposi
 * che avvengono davvero: tra giri se i giri sono più di uno o se segue un altro blocco, tra
 * esercizi se sono più di uno.
 */
export function timingSummary({ blocks }: Workout): string {
  const rounds = blocks.map((block) => block.rounds).join(' + ');
  // Come in `compile`: dopo ogni blocco che non è l'ultimo c'è il suo riposo tra giri.
  const between = blocks
    .filter((b, i) => b.rounds > 1 || i < blocks.length - 1)
    .map((b) => b.restBetweenRoundsSec);
  const steps = blocks.filter((b) => b.steps.length > 1).map((b) => b.restBetweenStepsSec);
  const rests = [...new Set([...between, ...steps].filter((sec) => sec > 0))];
  let rest = 'senza riposo';
  // Tre valori diversi, o un blocco con riposo tra giri e uno senza: un numero solo mentirebbe.
  if (rests.length > 2 || (between.includes(0) && between.some((sec) => sec > 0)))
    rest = 'riposi diversi';
  else if (rests.length === 2) rest = `riposi ${rests[0]} e ${rests[1]} s`;
  else if (rests.length === 1) rest = `riposo ${rests[0]} s`;
  return `${rounds} ${rounds === '1' ? 'giro' : 'giri'}, ${rest}`;
}
