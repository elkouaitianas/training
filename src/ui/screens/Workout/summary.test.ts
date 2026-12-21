import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { compile } from '../../../domain/compiler';
import {
  completeReps,
  createEngine,
  end,
  pause,
  resume,
  skip,
  start,
  tick,
  workoutElapsedMs,
  type EngineState,
} from '../../../domain/engine';
import type { Block, Workout } from '../../../domain/model/types';
import type { RunnerSnapshot } from '../../../runner';
import { catalog } from '../Run/fixtures';
import { formatDuration, summarize } from './summary';

const block = (rounds: number, steps: number, rest = 0): Block => ({
  rounds,
  steps: Array.from({ length: steps }, () => ({ kind: 'time', exerciseId: 'squat', seconds: 10 })),
  restBetweenStepsSec: rest,
  restBetweenRoundsSec: rest,
});

const workout = (blocks: Block[]): Workout => ({
  id: 'w',
  name: 'W',
  description: 'd',
  categories: ['core'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: 3,
  transitionSec: 5,
  blocks,
});

const snap = (state: EngineState, now: number): RunnerSnapshot => ({
  state,
  segment: null,
  remainingMs: 0,
  segmentProgress: 0,
  workoutElapsedMs: workoutElapsedMs(state, now),
  currentRound: 0,
});

/** Due blocchi: 2 giri da 2 esercizi e 1 giro da 1 esercizio. */
const timeline = compile(workout([block(2, 2), block(1, 1)]), catalog);
const exerciseAt = timeline.flatMap((s, i) => (s.kind === 'exercise' ? [i] : []));
const at = (index: number, status: EngineState['status'], endedEarly: boolean) =>
  snap({ ...createEngine(timeline), status, index, endedEarly }, 0);

describe('summarize', () => {
  it.each([
    [0, 0, 0],
    [1, 1, 0],
    [2, 2, 1],
    [3, 3, 1],
    [4, 4, 2],
  ])(
    'REQ-RUN-15: con Termina sull’esercizio n. %i conta %i esercizi e %i giri',
    (n, exercises, rounds) => {
      expect(summarize(timeline, at(exerciseAt[n]!, 'finished', true))).toEqual({
        durationMs: 0,
        completed: false,
        exercisesCompleted: exercises,
        roundsCompleted: rounds,
      });
    },
  );

  it('REQ-RUN-15: Termina nella transizione dopo l’ultimo esercizio di un giro conta il giro', () => {
    const transition = exerciseAt[1]! + 1;
    expect(timeline[transition]!.kind).toBe('transition');
    expect(summarize(timeline, at(transition, 'finished', true))).toMatchObject({
      exercisesCompleted: 2,
      roundsCompleted: 1,
    });
  });

  it('REQ-RUN-15: a fine naturale conta tutto, giri dei due blocchi compresi', () => {
    expect(summarize(timeline, at(timeline.length - 1, 'finished', false))).toMatchObject({
      completed: true,
      exercisesCompleted: 5,
      roundsCompleted: 3,
    });
  });

  it('REQ-RUN-15: un allenamento in corso non è completato', () => {
    expect(summarize(timeline, at(exerciseAt[2]!, 'running', false))).toMatchObject({
      completed: false,
      exercisesCompleted: 2,
      roundsCompleted: 1,
    });
  });

  it('REQ-RUN-15 / REQ-HIST-01: proprietà su timeline compilate e sequenze di azioni', () => {
    const arbitrary = fc.record({
      blocks: fc.array(
        fc.record({
          rounds: fc.integer({ min: 1, max: 3 }),
          steps: fc.integer({ min: 1, max: 3 }),
          rest: fc.constantFrom(0, 20),
        }),
        { minLength: 1, maxLength: 3 },
      ),
      actions: fc.array(
        fc.record({
          step: fc.constantFrom(tick, skip, completeReps),
          delta: fc.integer({ min: 0, max: 30_000 }),
        }),
        { maxLength: 60 },
      ),
      endEarly: fc.boolean(),
    });
    fc.assert(
      fc.property(arbitrary, ({ blocks, actions, endEarly }) => {
        const t = compile(workout(blocks.map((b) => block(b.rounds, b.steps, b.rest))), catalog);
        let now = 0;
        let state = start(createEngine(t), now).state;
        for (const { step, delta } of actions) {
          now += delta;
          state = step(state, now).state;
        }
        state = endEarly ? end(state, now).state : tick(state, now + 1e9).state;
        const result = summarize(t, snap(state, now));
        const passed = state.endedEarly ? state.index : t.length;
        const done = t.slice(0, passed).filter((s) => s.kind === 'exercise');
        const skipped = done.filter((s) => state.skipped.includes(t.indexOf(s)));
        // Un giro è completo se i suoi esercizi superati sono tanti quanti i passi del blocco.
        const rounds = blocks.reduce(
          (sum, b, blockIndex) =>
            sum +
            Array.from({ length: b.rounds }, (_, r) => r + 1).filter(
              (round) =>
                done.filter((s) => s.blockIndex === blockIndex && s.round === round).length ===
                b.steps,
            ).length,
          0,
        );
        expect(result).toEqual({
          durationMs: state.activeMsBeforeSegment,
          completed: !state.endedEarly,
          exercisesCompleted: done.length - skipped.length,
          roundsCompleted: rounds,
        });
      }),
    );
  });

  /** Avvia la timeline ed esegue `step` su ogni esercizio; gli altri segmenti scadono. */
  function run(step: (s: EngineState, now: number) => { state: EngineState }, pauseFirst = false) {
    const reps = compile(
      workout([
        {
          rounds: 2,
          steps: [{ kind: 'reps', exerciseId: 'squat', reps: 10 }],
          restBetweenStepsSec: 0,
          restBetweenRoundsSec: 0,
        },
      ]),
      catalog,
    );
    let now = 0;
    let state = start(createEngine(reps), now).state;
    while (state.status !== 'finished') {
      const segment = state.timeline[state.index]!;
      if (segment.kind === 'exercise') {
        now += 1000;
        if (pauseFirst) state = pause(state, now).state;
        state = step(state, now).state;
        if (state.status === 'paused') state = resume(state, now).state;
      } else {
        now += segment.durationMs;
        state = tick(state, now).state;
      }
    }
    return summarize(reps, snap(state, now));
  }

  it.each([
    ['Salta', 0, () => run(skip)],
    ['Salta in pausa', 0, () => run(skip, true)],
    ['fine naturale', 2, () => run((s, now) => tick(s, now + 60_000))],
    ['completeReps', 2, () => run(completeReps)],
    ['Termina', 0, () => run(end)],
  ])('REQ-RUN-15 / REQ-HIST-01 / D-061: %s conta %i esercizi', (_, exercises, result) => {
    expect(result().exercisesCompleted).toBe(exercises);
  });

  it.each([
    [0, '00:00'],
    [999, '00:00'],
    [59_999, '00:59'],
    [61_000, '01:01'],
    [3_725_000, '62:05'],
  ])('REQ-RUN-09 / REQ-RUN-15: %i ms si scrive %s', (ms, text) => {
    expect(formatDuration(ms)).toBe(text);
  });
});
