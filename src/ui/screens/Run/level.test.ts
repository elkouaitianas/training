import { compile, type Segment } from '../../../domain/compiler';
import * as engine from '../../../domain/engine';
import type { Workout } from '../../../domain/model/types';
import type { RunnerSnapshot } from '../../../runner';
import { catalog } from './fixtures';
import { levelValue } from './level';

/* Avvio 10 s; flessioni 10 rip. (24 s); transizione 5 s senza riposo; squat 20 s;
 * riposo 25 s e transizione 5 s; poi il secondo giro. */
const workout: Workout = {
  id: 'w',
  name: 'w',
  description: 'w',
  categories: ['core'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: 10,
  transitionSec: 5,
  blocks: [
    {
      rounds: 2,
      steps: [
        { kind: 'reps', exerciseId: 'flessioni', reps: 10 },
        { kind: 'time', exerciseId: 'squat', seconds: 20 },
      ],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 30,
    },
  ],
};
const timeline = compile(workout, catalog);
const KINDS = ['countdown', 'exercise', 'transition', 'exercise', 'rest', 'transition'] as const;

function snapshot(state: engine.EngineState, now: number): RunnerSnapshot {
  return {
    state,
    segment: engine.currentSegment(state),
    remainingMs: engine.remainingMs(state, now),
    segmentProgress: engine.segmentProgress(state, now),
    workoutElapsedMs: engine.workoutElapsedMs(state, now),
    currentRound: engine.currentRound(state),
  };
}
/** Valore del segmento `index` dopo `progress` della sua durata. */
function at(index: number, progress: number, line: Segment[] = timeline): number {
  const started = engine.start({ ...engine.createEngine(line), index }, 0).state;
  const state = { ...started, index };
  return levelValue(snapshot(state, progress * line[index]!.durationMs));
}

it('la timeline di prova ha le fasi attese', () => {
  expect(timeline.slice(0, 6).map((s) => s.kind)).toEqual(KINDS);
});

it.each([
  ['conto iniziale', 0, 0, 0.5, 1],
  ['esercizio a ripetizioni', 1, 1, 0.5, 0],
  ['transizione senza riposo', 2, 0, 0.5, 1],
  ['esercizio a tempo', 3, 1, 0.5, 0],
  // Riposo 25 s + transizione 5 s: un solo riempimento da 0 a 1.
  ['riposo', 4, 0, 12.5 / 30, 25 / 30],
  ['transizione dopo il riposo', 5, 25 / 30, 27.5 / 30, 1],
])('REQ-RUN-18: %s, inizio, metà e fine', (_, index, start, middle, end) => {
  expect(at(index, 0)).toBeCloseTo(start, 10);
  expect(at(index, 0.5)).toBeCloseTo(middle, 10);
  expect(at(index, 1)).toBeCloseTo(end, 10);
});

it('REQ-RUN-18: dal riposo alla transizione il colore non salta', () => {
  expect(Math.abs(at(4, 1) - at(5, 0))).toBeLessThan(1e-12);
});

it('REQ-RUN-18: una transizione dopo un esercizio non eredita nulla; un riposo da solo va fino a 1', () => {
  expect(at(2, 0)).toBe(0);
  const alone = timeline.slice(0, 5);
  expect(at(4, 0.5, alone)).toBeCloseTo(0.5, 10);
});

it('REQ-RUN-18: senza segmento il valore è 0', () => {
  const state = engine.createEngine([]);
  expect(levelValue(snapshot(state, 0))).toBe(0);
});

it('REQ-RUN-18 / REQ-RUN-09: dopo Salta e dopo Ricomincia', () => {
  let state = engine.start(engine.createEngine(timeline), 0).state;
  const value = (now: number) => levelValue(snapshot(state, now));
  state = engine.skip(state, 4000).state; // salta il conto: esercizio pieno
  expect(value(4000)).toBe(1);
  expect(value(16_000)).toBeCloseTo(0.5, 10);
  state = engine.restartSegment(state, 16_000).state;
  expect(value(16_000)).toBe(1);
  state = engine.skip(state, 16_000).state; // transizione senza riposo: da 0
  expect(value(16_000)).toBe(0);
  state = engine.skip(state, 17_000).state; // squat
  state = engine.skip(state, 18_000).state; // riposo
  expect(value(18_000)).toBe(0);
  state = engine.skip(state, 19_000).state; // salta il riposo: la transizione parte da 25/30
  expect(value(19_000)).toBeCloseTo(25 / 30, 10);
  state = engine.restartSegment(state, 21_000).state;
  expect(value(21_000)).toBeCloseTo(25 / 30, 10);
});
