import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { compile, plannedDurationMs } from '../../../domain/compiler';
import { LIMITS } from '../../../domain/model/limits';
import { validateWorkout } from '../../../domain/model/validate';
import type { Block, Workout } from '../../../domain/model/types';
import { catalog, exerciseOf } from '../Run/fixtures';
import { catalogOf, paramValue, setParam, stepParam, timelineOf, type Param } from './params';

type FieldName = 'rounds' | 'reps' | 'seconds' | 'restBetweenRoundsSec' | 'restBetweenStepsSec';

const block = (): Block => ({
  rounds: 3,
  steps: [
    { kind: 'reps', exerciseId: 'flessioni', reps: 10 },
    { kind: 'time', exerciseId: 'squat', seconds: 40 },
  ],
  restBetweenStepsSec: 10,
  restBetweenRoundsSec: 30,
});

const workout: Workout = {
  id: 'w',
  name: 'Prova',
  description: 'd',
  categories: ['core'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: 3,
  transitionSec: 5,
  blocks: [block(), block()],
};

/** Ogni parametro modificabile, con il campo che ne fissa limiti e passo. */
const params: [Param, FieldName, number][] = [0, 1].flatMap((b): [Param, FieldName, number][] => [
  [{ block: b, field: 'rounds' }, 'rounds', 1],
  [{ block: b, field: 'restBetweenRoundsSec' }, 'restBetweenRoundsSec', 5],
  [{ block: b, field: 'restBetweenStepsSec' }, 'restBetweenStepsSec', 5],
  [{ block: b, step: 0 }, 'reps', 1],
  [{ block: b, step: 1 }, 'seconds', 5],
]);

/** Il workout atteso, costruito senza usare il codice in prova. */
function expected(param: Param, value: number): Workout {
  const copy = structuredClone(workout);
  const target = copy.blocks[param.block]!;
  if ('field' in param) target[param.field] = value;
  else {
    const step = target.steps[param.step]!;
    if (step.kind === 'reps') step.reps = value;
    else step.seconds = value;
  }
  return copy;
}

const inRange = fc.constantFrom(...params).chain(([param, field]) =>
  fc.record({
    param: fc.constant(param),
    value: fc.integer(LIMITS[field]),
  }),
);

const outOfRange = fc.constantFrom(...params).chain(([param, field]) =>
  fc.record({
    param: fc.constant(param),
    value: fc.oneof(
      fc.integer({ min: -1000, max: LIMITS[field].min - 1 }),
      fc.integer({ min: LIMITS[field].max + 1, max: 5000 }),
      fc.integer(LIMITS[field]).map((n) => n + 0.5),
      fc.constant(Number.NaN),
    ),
  }),
);

describe('params', () => {
  it('REQ-PRE-03: cambia solo il valore scelto e non tocca l’originale', async () => {
    const before = structuredClone(workout);
    await fc.assert(
      fc.asyncProperty(inRange, async ({ param, value }) => {
        const edited = setParam(workout, catalog, param, value);
        expect(edited).toEqual(expected(param, value));
        expect(paramValue(edited, param)).toBe(value);
        expect(workout).toEqual(before);
      }),
    );
  });

  it('REQ-PRE-03 / REQ-WK-05: la durata segue il workout modificato', async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(inRange, { maxLength: 6 }), async (edits) => {
        const edited = edits.reduce((w, e) => setParam(w, catalog, e.param, e.value), workout);
        const wanted = edits.reduce((w, e) => {
          const one = expected(e.param, e.value);
          const blocks = w.blocks.map((b, i) => {
            if (i !== e.param.block) return b;
            if ('field' in e.param) return { ...b, [e.param.field]: e.value };
            const index = e.param.step;
            return {
              ...b,
              steps: b.steps.map((s, j) => (j === index ? one.blocks[i]!.steps[j]! : s)),
            };
          });
          return { ...w, blocks };
        }, workout);
        expect(plannedDurationMs(timelineOf(edited, exerciseOf))).toBe(
          plannedDurationMs(compile(wanted, catalog)),
        );
      }),
    );
  });

  it('REQ-WK-04: un valore fuori limite è rifiutato da validate e non entra', async () => {
    await fc.assert(
      fc.asyncProperty(outOfRange, async ({ param, value }) => {
        expect(validateWorkout(expected(param, value), catalog)).not.toEqual([]);
        expect(setParam(workout, catalog, param, value)).toBe(workout);
      }),
    );
  });

  it.each(params)('REQ-PRE-03: un tocco su %j usa il passo di %s', (param, _, size) => {
    const start = paramValue(workout, param);
    expect(paramValue(stepParam(workout, catalog, param, 1), param)).toBe(start + size);
    expect(paramValue(stepParam(workout, catalog, param, -1), param)).toBe(start - size);
  });

  it.each(params)('REQ-WK-04: %j si ferma sui limiti di %s', (param, field, size) => {
    const { min, max } = LIMITS[field];
    for (const [limit, direction] of [
      [min, -1],
      [max, 1],
    ] as const) {
      // Da un passo parziale si arriva esattamente al limite.
      const near = setParam(workout, catalog, param, limit - direction * (size > 1 ? 2 : 1));
      const atLimit = stepParam(near, catalog, param, direction);
      expect(paramValue(atLimit, param)).toBe(limit);
      expect(stepParam(atLimit, catalog, param, direction)).toBe(atLimit);
    }
  });

  it('REQ-PRE-03: il catalogo contiene gli esercizi di tutti i blocchi', () => {
    const two = {
      ...workout,
      blocks: [
        { ...block(), steps: [block().steps[0]!] },
        { ...block(), steps: [block().steps[1]!] },
      ],
    };
    expect(catalogOf(two, exerciseOf)).toEqual(catalog);
  });
});
