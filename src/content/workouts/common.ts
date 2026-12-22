import { DEFAULTS } from '../../domain/model/limits';
import { LEVELS } from '../../domain/model/validate';
import type { Level, Step, Workout } from '../../domain/model/types';

/** Parti comuni dei workout (docs/T-912-PROPOSTA.md). */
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

/** Un passo uguale per tutti, oppure uno per livello: principiante, intermedio, avanzato. */
export type Row = Step | readonly [Step, Step, Step];

/** Le tre versioni di un allenamento. */
export type Versions = Readonly<Record<Level, Workout>>;

export const workout = (
  data: Pick<Workout, 'id' | 'name' | 'description' | 'categories'> & {
    rounds: number;
    restBetweenRoundsSec: number;
    restBetweenStepsSec?: number;
    steps: readonly Row[];
  },
): Versions => {
  const { rounds, restBetweenRoundsSec, restBetweenStepsSec, steps, ...common } = data;
  const version = (level: Level, column: number): Workout => ({
    ...common,
    level,
    equipment: 'tappetino',
    countdownSec: DEFAULTS.countdownSec,
    transitionSec: DEFAULTS.transitionSec,
    blocks: [
      {
        rounds,
        steps: steps.map((row) => ('kind' in row ? row : (row[column] as Step))),
        restBetweenStepsSec: restBetweenStepsSec ?? DEFAULTS.restBetweenStepsSec,
        restBetweenRoundsSec,
      },
    ],
  });
  return Object.fromEntries(LEVELS.map((level, i) => [level, version(level, i)])) as Versions;
};
