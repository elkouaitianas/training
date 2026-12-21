import { DEFAULTS } from '../../domain/model/limits';
import type { Block, Step, Workout } from '../../domain/model/types';

/** Parti comuni dei workout (docs/CONTENT_PLAN.md §3). */
export const reps = (exerciseId: string, count: number): Step => ({
  kind: 'reps',
  exerciseId,
  reps: count,
});

export const time = (exerciseId: string, seconds: number): Step => ({
  kind: 'time',
  exerciseId,
  seconds,
});

export const block = (
  rounds: number,
  steps: Step[],
  restBetweenRoundsSec: number = DEFAULTS.restBetweenRoundsSec,
): Block => ({
  rounds,
  steps,
  restBetweenStepsSec: DEFAULTS.restBetweenStepsSec,
  restBetweenRoundsSec,
});

export const workout = (
  data: Pick<Workout, 'id' | 'name' | 'description' | 'categories' | 'level' | 'blocks'>,
): Workout => ({
  ...data,
  equipment: 'tappetino',
  countdownSec: DEFAULTS.countdownSec,
  transitionSec: DEFAULTS.transitionSec,
});
