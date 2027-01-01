import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { compile, plannedDurationMs } from '../../../domain/compiler';
import { LIMITS } from '../../../domain/model/limits';
import { validateWorkout } from '../../../domain/model/validate';
import { CATALOG } from '../../../content';
import type { Block, Step, Workout } from '../../../domain/model/types';
import { catalog, exerciseOf } from '../Run/fixtures';
import { timelineOf } from '../Workout/session';
import {
  applyEdits,
  NO_EDITS,
  paramValue,
  recordEdits,
  setParam,
  timingSummary,
  stepParam,
  type Param,
} from './params';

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
});

describe('applyEdits / recordEdits', () => {
  const computed: Workout = {
    id: 'w',
    name: 'n',
    description: 'd',
    categories: ['core'],
    level: 'principiante',
    equipment: 'tappetino',
    countdownSec: 3,
    transitionSec: 5,
    blocks: [
      {
        rounds: 2,
        steps: [
          { kind: 'reps', exerciseId: 'squat', reps: 10 },
          { kind: 'time', exerciseId: 'plank', seconds: 20 },
        ],
        restBetweenStepsSec: 0,
        restBetweenRoundsSec: 30,
      },
    ],
  };
  const edit = (param: Parameters<typeof stepParam>[2]) =>
    stepParam(computed, CATALOG.exercises, param, 1);

  it('REQ-PRE-03: senza modifiche il workout è quello calcolato', () => {
    expect(applyEdits(computed, NO_EDITS)).toEqual(computed);
  });

  it('REQ-PRE-03 / REQ-LEV-02: la quantità vale solo per il suo esercizio', () => {
    const edits = recordEdits(NO_EDITS, computed, computed, edit({ block: 0, step: 0 }));
    expect(Object.keys(edits.amounts)).toEqual(['0-0-squat']);
    const other = (step: Step): Workout => ({
      ...computed,
      blocks: [{ ...computed.blocks[0]!, steps: [step, computed.blocks[0]!.steps[1]!] }],
    });
    expect(
      applyEdits(other({ kind: 'reps', exerciseId: 'squat-con-salto', reps: 6 }), edits).blocks[0]!
        .steps[0],
    ).toEqual({ kind: 'reps', exerciseId: 'squat-con-salto', reps: 6 });
    // Tornando a squat valgono di nuovo le 11 volte.
    const back = other({ kind: 'reps', exerciseId: 'squat', reps: 10 });
    expect(applyEdits(back, edits).blocks[0]!.steps[0]).toEqual({
      kind: 'reps',
      exerciseId: 'squat',
      reps: 11,
    });
    const timed: Step = { kind: 'time', exerciseId: 'plank', seconds: 40 };
    expect(applyEdits(other(timed), edits).blocks[0]!.steps[0]).toEqual(timed);
  });

  it('D-076: una quantità riportata al valore calcolato non è una modifica', () => {
    const up = edit({ block: 0, step: 1 });
    const edits = recordEdits(NO_EDITS, computed, computed, up);
    expect(Object.keys(edits.amounts)).toEqual(['0-1-plank']);
    expect(recordEdits(edits, computed, up, computed).amounts).toEqual({});
  });

  it('REQ-PRE-03: giri e riposi si tengono a parte', () => {
    const edits = recordEdits(NO_EDITS, computed, computed, edit({ block: 0, field: 'rounds' }));
    expect(edits.amounts).toEqual({});
    expect(edits.timing[0]).toEqual({ rounds: 3 });
    expect(applyEdits(computed, edits).blocks[0]!.rounds).toBe(3);
  });

  /** Lo stesso allenamento a un altro livello: cambiano i riposi (D-096). */
  const other: Workout = {
    ...computed,
    blocks: [{ ...computed.blocks[0]!, restBetweenRoundsSec: 45, restBetweenStepsSec: 10 }],
  };
  const fields = ['rounds', 'restBetweenRoundsSec', 'restBetweenStepsSec'] as const;

  it.each(fields)('D-096: cambiando solo %s si registra solo quel campo', (field) => {
    const next = edit({ block: 0, field });
    const edits = recordEdits(NO_EDITS, computed, computed, next);
    expect(edits.timing[0]).toEqual({ [field]: next.blocks[0]![field] });
    expect(applyEdits(other, edits).blocks[0]).toEqual({
      ...other.blocks[0]!,
      [field]: next.blocks[0]![field],
    });
  });

  it.each(fields)('D-096: %s riportato al valore calcolato segue di nuovo il livello', (field) => {
    const up = edit({ block: 0, field });
    const edits = recordEdits(NO_EDITS, computed, computed, up);
    const back = recordEdits(edits, computed, up, computed);
    expect(back.timing[0]).toEqual({});
    expect(applyEdits(other, back)).toEqual(other);
  });

  it('D-096: un valore cambiato a mano resta anche se il nuovo livello ha lo stesso', () => {
    const first = edit({ block: 0, field: 'restBetweenRoundsSec' });
    const edits = recordEdits(NO_EDITS, computed, computed, first);
    // Nel nuovo livello il riposo calcolato è già quello scelto; poi cambiano i giri.
    const level: Workout = { ...first };
    const rounds = stepParam(level, CATALOG.exercises, { block: 0, field: 'rounds' }, 1);
    expect(recordEdits(edits, level, level, rounds).timing[0]).toEqual({
      rounds: 3,
      restBetweenRoundsSec: 35,
    });
  });

  it('D-096: una seconda modifica tiene la prima', () => {
    const first = edit({ block: 0, field: 'restBetweenRoundsSec' });
    const second = stepParam(first, CATALOG.exercises, { block: 0, field: 'rounds' }, 1);
    const edits = recordEdits(
      recordEdits(NO_EDITS, computed, computed, first),
      computed,
      first,
      second,
    );
    expect(edits.timing[0]).toEqual({ rounds: 3, restBetweenRoundsSec: 35 });
  });
});

describe('timingSummary: riassunto di giri e riposo (REQ-PRE-01, D-101)', () => {
  const two = [
    { kind: 'reps' as const, exerciseId: 'flessioni', reps: 1 },
    { kind: 'reps' as const, exerciseId: 'squat', reps: 1 },
  ];
  const of = (...blocks: [number, number, number, number?][]) =>
    timingSummary({
      blocks: blocks.map(([rounds, between, step, count = 2]) => ({
        rounds,
        restBetweenRoundsSec: between,
        restBetweenStepsSec: step,
        steps: two.slice(0, count),
      })),
    } as unknown as Workout);

  it.each([
    [of([5, 45, 0]), '5 giri, riposo 45 s'],
    [of([5, 45, 10]), '5 giri, riposi 45 e 10 s'],
    [of([5, 30, 30]), '5 giri, riposo 30 s'],
    [of([5, 0, 10]), '5 giri, riposo 10 s'],
    [of([5, 0, 0]), '5 giri, senza riposo'],
    // Il riposo che non capita non si conta.
    [of([1, 45, 0]), '1 giro, senza riposo'],
    [of([1, 45, 10]), '1 giro, riposo 10 s'],
    [of([2, 45, 10, 1]), '2 giri, riposo 45 s'],
    // Più blocchi.
    [of([4, 30, 0], [3, 30, 0]), '4 + 3 giri, riposo 30 s'],
    [of([1, 0, 0], [1, 0, 0]), '1 + 1 giri, senza riposo'],
    // Il riposo di un blocco da un giro capita se dopo c'è un altro blocco (REQ-RUN-07).
    [of([1, 30, 0], [1, 30, 0]), '1 + 1 giri, riposo 30 s'],
    [of([1, 30, 0], [3, 20, 0]), '1 + 3 giri, riposi 30 e 20 s'],
    [of([4, 30, 0], [3, 20, 0]), '4 + 3 giri, riposi 30 e 20 s'],
    [of([4, 30, 0], [3, 0, 0]), '4 + 3 giri, riposi diversi'],
    [of([4, 30, 10], [3, 20, 0]), '4 + 3 giri, riposi diversi'],
  ])('%s = %s', (got, want) => {
    expect(got).toBe(want);
  });
});
