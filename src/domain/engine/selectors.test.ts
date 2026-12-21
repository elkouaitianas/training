import type { Segment } from '../compiler';
import { createEngine, end, pause, resume, skip, start, tick } from './engine';
import {
  currentRound,
  currentSegment,
  remainingMs,
  segmentProgress,
  workoutElapsedMs,
} from './selectors';
import type { EngineState } from './types';

const seg = (over: Partial<Segment> & Pick<Segment, 'kind' | 'durationMs'>): Segment => ({
  round: 1,
  roundsTotal: 1,
  blockIndex: 0,
  stepIndex: 0,
  ...over,
});

const S0 = seg({ kind: 'exercise', durationMs: 10_000, round: 1, roundsTotal: 3 });
const S1 = seg({ kind: 'rest', durationMs: 4_000, round: 2, roundsTotal: 3 });
const S2 = seg({ kind: 'exercise', durationMs: 8_000, round: 3, roundsTotal: 3 });
const TL = [S0, S1, S2];
const T0 = 500;
const running = (): EngineState => start(createEngine(TL), T0).state;

describe('REQ-RUN-03 remainingMs', () => {
  it('REQ-RUN-03 idle: durata piena del primo segmento', () => {
    expect(remainingMs(createEngine(TL), 123_456)).toBe(10_000);
  });
  it('REQ-RUN-03 running: durata - (now - segmentStartAt), nessun accumulo', () => {
    const s = running();
    expect(remainingMs(s, T0)).toBe(10_000);
    expect(remainingMs(s, T0 + 3_250)).toBe(6_750);
    expect(remainingMs(s, T0 + 3_250)).toBe(6_750);
  });
  it('REQ-RUN-03 running: limitato a [0, durata]', () => {
    const s = running();
    expect(remainingMs(s, T0 - 99)).toBe(10_000);
    expect(remainingMs(s, T0 + 99_999)).toBe(0);
  });
  it('REQ-RUN-06 paused: usa pausedAt, non now', () => {
    const p = pause(running(), T0 + 4_000).state;
    expect(remainingMs(p, T0 + 50_000)).toBe(6_000);
  });
  it('REQ-RUN-06 dopo resume il residuo è invariato', () => {
    const p = pause(running(), T0 + 4_000).state;
    const r = resume(p, T0 + 50_000).state;
    expect(remainingMs(r, T0 + 50_000)).toBe(6_000);
    expect(remainingMs(r, T0 + 51_000)).toBe(5_000);
  });
  it('REQ-RUN-03 finished: 0', () => {
    expect(remainingMs(end(running(), T0 + 1).state, T0 + 2)).toBe(0);
  });
  it('REQ-RUN-03 timeline vuota: 0', () => {
    expect(remainingMs(createEngine([]), 0)).toBe(0);
  });
});

describe('REQ-RUN-03 segmentProgress', () => {
  it('REQ-RUN-03 idle: 0', () => {
    expect(segmentProgress(createEngine(TL), 99)).toBe(0);
  });
  it('REQ-RUN-03 running: elapsed / durata', () => {
    const s = running();
    expect(segmentProgress(s, T0)).toBe(0);
    expect(segmentProgress(s, T0 + 2_500)).toBe(0.25);
    expect(segmentProgress(s, T0 + 10_000)).toBe(1);
    expect(segmentProgress(s, T0 + 20_000)).toBe(1);
  });
  it('REQ-RUN-06 paused: congelato a pausedAt', () => {
    const p = pause(running(), T0 + 5_000).state;
    expect(segmentProgress(p, T0 + 9_000)).toBe(0.5);
  });
  it('REQ-RUN-03 finished: 1', () => {
    expect(segmentProgress(end(running(), T0 + 1).state, T0 + 2)).toBe(1);
  });
  it('REQ-RUN-03 timeline vuota e durata zero: 0', () => {
    expect(segmentProgress(createEngine([]), 0)).toBe(0);
    expect(segmentProgress(createEngine([seg({ kind: 'rest', durationMs: 0 })]), 0)).toBe(0);
  });
});

describe('REQ-RUN-04 workoutElapsedMs', () => {
  it('REQ-RUN-04 idle: 0', () => {
    expect(workoutElapsedMs(createEngine(TL), 5_000)).toBe(0);
  });
  it('REQ-RUN-04 running: accumulato + elapsed del segmento', () => {
    let s = running();
    s = skip(s, T0 + 4_000).state;
    expect(workoutElapsedMs(s, T0 + 4_000)).toBe(4_000);
    expect(workoutElapsedMs(s, T0 + 6_500)).toBe(6_500);
  });
  it('REQ-RUN-06 le pause non contano', () => {
    let s = running();
    s = pause(s, T0 + 3_000).state;
    expect(workoutElapsedMs(s, T0 + 90_000)).toBe(3_000);
    s = resume(s, T0 + 90_000).state;
    expect(workoutElapsedMs(s, T0 + 92_000)).toBe(5_000);
    s = pause(s, T0 + 92_000).state;
    s = resume(s, T0 + 200_000).state;
    expect(workoutElapsedMs(s, T0 + 201_000)).toBe(6_000);
  });
  it('REQ-RUN-04 finished: valore congelato', () => {
    const e = end(running(), T0 + 7_000).state;
    expect(workoutElapsedMs(e, T0 + 7_000)).toBe(7_000);
    expect(workoutElapsedMs(e, T0 + 700_000)).toBe(7_000);
  });
  it('REQ-RUN-04 finished naturale: somma esatta delle durate', () => {
    const e = tick(running(), T0 + 1_000_000).state;
    expect(workoutElapsedMs(e, T0 + 2_000_000)).toBe(22_000);
  });
});

describe('REQ-RUN-10 currentSegment e currentRound', () => {
  it('REQ-RUN-10 idle: primo segmento, giro 1', () => {
    const s = createEngine(TL);
    expect(currentSegment(s)).toBe(S0);
    expect(currentRound(s)).toBe(1);
  });
  it('REQ-RUN-10 running: segmento e giro correnti', () => {
    const s = skip(running(), T0 + 100).state;
    expect(currentSegment(s)).toBe(S1);
    expect(currentRound(s)).toBe(2);
  });
  it("REQ-RUN-10 finished: segmento null, giro = roundsTotal dell'ultimo", () => {
    const e = end(running(), T0 + 100).state;
    expect(currentSegment(e)).toBeNull();
    expect(currentRound(e)).toBe(3);
  });
  it('REQ-RUN-10 timeline vuota: null e giro 0', () => {
    const s = createEngine([]);
    expect(currentSegment(s)).toBeNull();
    expect(currentRound(s)).toBe(0);
    expect(currentRound(start(s, 0).state)).toBe(0);
  });
});
