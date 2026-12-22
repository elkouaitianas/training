import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { compile, type Segment } from '../../../domain/compiler';
import {
  completeReps,
  createEngine,
  end,
  pause,
  restartSegment,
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

type ActionName = 'tick' | 'skip' | 'completeReps' | 'pause' | 'resume' | 'restartSegment';

const block = (rounds: number, steps: number, rest = 0, reps = false): Block => ({
  rounds,
  steps: Array.from({ length: steps }, () =>
    reps
      ? { kind: 'reps', exerciseId: 'squat', reps: 4 }
      : { kind: 'time', exerciseId: 'squat', seconds: 10 },
  ),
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

  /**
   * Modello indipendente dal motore: dalla timeline e dalle azioni calcola il segmento
   * corrente, il tempo attivo e gli esercizi chiusi con "Salta".
   */
  function model(t: Segment[]) {
    let index = 0;
    let elapsed = 0;
    let closedMs = 0;
    let paused = false;
    const skipped = new Set<number>();
    const close = () => {
      closedMs += elapsed;
      elapsed = 0;
      index += 1;
    };
    return {
      wait(delta: number) {
        if (paused) return;
        elapsed += delta;
        while (index < t.length && elapsed >= t[index]!.durationMs) {
          const rest = elapsed - t[index]!.durationMs;
          elapsed = t[index]!.durationMs;
          close();
          elapsed = rest;
        }
        if (index === t.length) elapsed = 0;
      },
      act(name: ActionName) {
        const segment = t[index];
        if (!segment) return;
        if (name === 'pause') paused = true;
        if (name === 'resume') paused = false;
        if (name === 'restartSegment') {
          closedMs += elapsed;
          elapsed = 0;
        }
        if (name === 'skip') {
          if (segment.kind === 'exercise') skipped.add(index);
          close();
        }
        const reps = segment.kind === 'exercise' && 'reps' in segment.target!;
        if (name === 'completeReps' && !paused && reps) close();
      },
      outcome(endEarly: boolean) {
        const completed = !endEarly || index === t.length;
        const passed = completed ? t.length : index;
        const left = t.slice(index).reduce((sum, s) => sum + s.durationMs, 0);
        const durationMs = closedMs + (completed ? left : elapsed);
        return { completed, passed, skipped, durationMs };
      },
    };
  }

  it('REQ-RUN-15 / REQ-HIST-01 / D-061: proprietà su timeline compilate e sequenze di azioni', async () => {
    const engine = { tick, skip, completeReps, pause, resume, restartSegment };
    const arbitrary = fc.record({
      blocks: fc.array(
        fc.record({
          rounds: fc.integer({ min: 1, max: 3 }),
          steps: fc.integer({ min: 1, max: 3 }),
          rest: fc.constantFrom(0, 20),
          reps: fc.boolean(),
        }),
        { minLength: 1, maxLength: 3 },
      ),
      actions: fc.array(
        fc.record({
          name: fc.constantFrom(...(Object.keys(engine) as ActionName[])),
          delta: fc.integer({ min: 0, max: 8000 }),
        }),
        { maxLength: 30, size: 'max' },
      ),
      endEarly: fc.boolean(),
    });
    await fc.assert(
      fc.property(arbitrary, ({ blocks, actions, endEarly }) => {
        const t = compile(
          workout(blocks.map((b) => block(b.rounds, b.steps, b.rest, b.reps))),
          catalog,
        );
        const expected = model(t);
        let now = 0;
        let state = start(createEngine(t), now).state;
        for (const { name, delta } of actions) {
          now += delta;
          state = engine[name](state, now).state;
          expected.wait(delta);
          if (name !== 'tick') expected.act(name);
        }
        if (endEarly) state = end(state, now).state;
        else state = tick(resume(state, now).state, now + 1e9).state;
        const { completed, passed, skipped, durationMs } = expected.outcome(endEarly);
        const done = t.slice(0, passed).filter((s) => s.kind === 'exercise');
        // Un giro arriva alla fine se i suoi esercizi superati sono quanti i passi del blocco.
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
        expect(summarize(t, snap(state, now))).toEqual({
          durationMs,
          completed,
          exercisesCompleted: done.filter((s) => !skipped.has(t.indexOf(s))).length,
          roundsCompleted: rounds,
        });
      }),
      { numRuns: 300 },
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
    ['Salta', 0, 2, () => run(skip)],
    ['Salta in pausa', 0, 2, () => run(skip, true)],
    ['fine naturale', 2, 2, () => run((s, now) => tick(s, now + 60_000))],
    ['completeReps', 2, 2, () => run(completeReps)],
    ['Termina', 0, 0, () => run(end)],
  ])(
    'REQ-RUN-15 / REQ-HIST-01 / D-061: %s conta %i esercizi e %i giri',
    (_, exercises, rounds, result) => {
      expect(result()).toMatchObject({
        exercisesCompleted: exercises,
        roundsCompleted: rounds,
      });
    },
  );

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
