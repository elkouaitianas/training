/* Modifiche ai parametri prima della partenza (REQ-PRE-03). Solo funzioni pure. */
import { compile, type Segment } from '../../../domain/compiler';
import { LIMITS } from '../../../domain/model/limits';
import { validateWorkout } from '../../../domain/model/validate';
import type { Block, Catalog, Exercise, Step, Workout } from '../../../domain/model/types';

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

/** Il catalogo degli esercizi usati dal workout. */
export function catalogOf(workout: Workout, exerciseOf: (id: string) => Exercise): Catalog {
  const ids = workout.blocks.flatMap((block) => block.steps.map((step) => step.exerciseId));
  return Object.fromEntries(ids.map((id) => [id, exerciseOf(id)]));
}

export function timelineOf(workout: Workout, exerciseOf: (id: string) => Exercise): Segment[] {
  return compile(workout, catalogOf(workout, exerciseOf));
}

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
