import type { Segment } from '../compiler';
import { plannedDurationMs } from '../compiler';
import {
  completeReps,
  createEngine,
  end,
  pause,
  restartSegment,
  resume,
  segmentElapsed,
  skip,
  start,
  tick,
} from './engine';
import { workoutElapsedMs } from './selectors';
import type { EngineEvent, EngineState, Result } from './types';

const seg = (over: Partial<Segment> & Pick<Segment, 'kind' | 'durationMs'>): Segment => ({
  round: 1,
  roundsTotal: 1,
  blockIndex: 0,
  stepIndex: 0,
  ...over,
});

const reps = (durationMs: number, n = 10): Segment =>
  seg({ kind: 'exercise', durationMs, exerciseId: 'e', target: { reps: n } });
const timed = (durationMs: number): Segment =>
  seg({
    kind: 'exercise',
    durationMs,
    exerciseId: 'e',
    target: { seconds: durationMs / 1000 },
  });
const rest = (durationMs: number): Segment => seg({ kind: 'rest', durationMs });

const started = (index: number, segment: Segment): EngineEvent => ({
  type: 'SEGMENT_STARTED',
  index,
  segment,
});
const cd = (secondsLeft: 3 | 2 | 1): EngineEvent => ({ type: 'COUNTDOWN_SECOND', secondsLeft });
const finished = (completed: boolean): EngineEvent => ({ type: 'FINISHED', completed });

const A = reps(10_000);
const B = rest(5_000);
const C = timed(20_000);
const TL: Segment[] = [A, B, C];
const T0 = 1_000;

const running = (timeline: Segment[] = TL, now = T0): EngineState =>
  start(createEngine(timeline), now).state;
const paused = (timeline: Segment[] = TL, at = T0 + 4_000): EngineState =>
  pause(running(timeline), at).state;
const done = (): EngineState => end(running(), T0 + 1_000).state;

const base = (over: Partial<EngineState>): EngineState => ({
  status: 'running',
  timeline: TL,
  index: 0,
  segmentStartAt: T0,
  pausedAt: null,
  activeMsBeforeSegment: 0,
  endedEarly: false,
  skipped: [],
  lastCountdownSecond: null,
  ...over,
});

const deepFreeze = <T>(o: T): T => {
  if (o && typeof o === 'object') {
    Object.freeze(o);
    for (const v of Object.values(o)) deepFreeze(v);
  }
  return o;
};

describe('REQ-RUN-09 createEngine', () => {
  it('stato idle iniziale completo', () => {
    expect(createEngine(TL)).toEqual({
      status: 'idle',
      timeline: TL,
      index: 0,
      segmentStartAt: 0,
      pausedAt: null,
      activeMsBeforeSegment: 0,
      endedEarly: false,
      skipped: [],
      lastCountdownSecond: null,
    });
  });
});

describe('REQ-RUN-09 tabella stato x azione', () => {
  type Action = (s: EngineState, now: number) => Result;
  const actions: [string, Action][] = [
    ['start', start],
    ['tick', tick],
    ['pause', pause],
    ['resume', resume],
    ['skip', skip],
    ['restartSegment', restartSegment],
    ['completeReps', completeReps],
    ['end', end],
  ];
  // true = azione ammessa nello stato
  const allowed: Record<string, Record<string, boolean>> = {
    idle: { start: true, end: true },
    running: {
      tick: true,
      pause: true,
      skip: true,
      restartSegment: true,
      completeReps: true,
      end: true,
    },
    paused: { resume: true, skip: true, restartSegment: true, end: true },
    finished: {},
  };
  const makers: Record<string, () => EngineState> = {
    idle: () => createEngine(TL),
    running: () => running(),
    paused: () => paused(),
    finished: () => done(),
  };
  for (const [status, make] of Object.entries(makers)) {
    for (const [name, fn] of actions) {
      if (allowed[status]?.[name]) continue;
      it(`REQ-RUN-09 ${name} in ${status}: stesso oggetto, nessun evento`, () => {
        const s = make();
        const r = fn(s, T0 + 7_777);
        expect(r.state).toBe(s);
        expect(r.events).toEqual([]);
      });
    }
  }

  it('REQ-RUN-09 start in idle -> running, segmento 0 da now', () => {
    const r = start(createEngine(TL), 5_000);
    expect(r).toEqual({
      state: {
        status: 'running',
        timeline: TL,
        index: 0,
        segmentStartAt: 5_000,
        pausedAt: null,
        activeMsBeforeSegment: 0,
        endedEarly: false,
        skipped: [],
        lastCountdownSecond: null,
      },
      events: [started(0, A)],
    });
  });

  it('REQ-RUN-09 pause in running -> paused, pausedAt = now, evento PAUSED', () => {
    const r = pause(running(), T0 + 4_000);
    expect(r).toEqual({
      state: base({ status: 'paused', pausedAt: T0 + 4_000 }),
      events: [{ type: 'PAUSED' }],
    });
  });

  it('REQ-RUN-09 resume in paused -> running, segmentStartAt += now - pausedAt', () => {
    const r = resume(paused(), T0 + 9_000);
    expect(r).toEqual({
      state: base({ segmentStartAt: T0 + 5_000 }),
      events: [{ type: 'RESUMED' }],
    });
  });

  it('REQ-RUN-09 skip in running: elapsed accumulato, successivo da now', () => {
    const r = skip(running(), T0 + 4_000);
    expect(r).toEqual({
      state: base({
        skipped: [0],
        index: 1,
        segmentStartAt: T0 + 4_000,
        activeMsBeforeSegment: 4_000,
      }),
      events: [started(1, B)],
    });
  });

  it('REQ-RUN-09 skip in paused: resta paused, nuovo segmento a tempo pieno', () => {
    const r = skip(paused(), T0 + 9_000);
    expect(r).toEqual({
      state: base({
        status: 'paused',
        skipped: [0],
        index: 1,
        segmentStartAt: T0 + 9_000,
        pausedAt: T0 + 9_000,
        activeMsBeforeSegment: 4_000,
      }),
      events: [started(1, B)],
    });
  });

  it('REQ-RUN-09 skip in paused: la ripresa dopo lo skip rispetta il tempo pieno', () => {
    const s = skip(paused(), T0 + 9_000).state;
    const r = resume(s, T0 + 20_000);
    expect(r.state).toEqual(
      base({ skipped: [0], index: 1, segmentStartAt: T0 + 20_000, activeMsBeforeSegment: 4_000 }),
    );
  });

  it("REQ-RUN-09 skip dell'ultimo segmento in running -> FINISHED completed true", () => {
    const s = running([A]);
    const r = skip(s, T0 + 3_000);
    expect(r).toEqual({
      state: base({
        timeline: [A],
        skipped: [0],
        status: 'finished',
        activeMsBeforeSegment: 3_000,
      }),
      events: [finished(true)],
    });
  });

  it("REQ-RUN-09 skip dell'ultimo segmento in paused -> FINISHED completed true", () => {
    const s = pause(running([A]), T0 + 3_000).state;
    const r = skip(s, T0 + 8_000);
    expect(r).toEqual({
      state: base({
        timeline: [A],
        skipped: [0],
        status: 'finished',
        activeMsBeforeSegment: 3_000,
      }),
      events: [finished(true)],
    });
  });

  it('REQ-RUN-09 restartSegment in running', () => {
    const r = restartSegment(running(), T0 + 4_000);
    expect(r).toEqual({
      state: base({ segmentStartAt: T0 + 4_000, activeMsBeforeSegment: 4_000 }),
      events: [started(0, A)],
    });
  });

  it('REQ-RUN-09 restartSegment in paused: resta paused', () => {
    const r = restartSegment(paused(), T0 + 9_000);
    expect(r).toEqual({
      state: base({
        status: 'paused',
        segmentStartAt: T0 + 9_000,
        pausedAt: T0 + 9_000,
        activeMsBeforeSegment: 4_000,
      }),
      events: [started(0, A)],
    });
  });

  it('REQ-RUN-03 / REQ-RUN-09 completeReps su esercizio a reps: come skip (il tocco passa subito alla fase successiva)', () => {
    const r = completeReps(running(), T0 + 4_000);
    expect(r).toEqual({
      state: base({ index: 1, segmentStartAt: T0 + 4_000, activeMsBeforeSegment: 4_000 }),
      events: [started(1, B)],
    });
  });

  it('REQ-RUN-09 completeReps su esercizio a tempo: nessun effetto', () => {
    const s = skip(skip(running(), T0 + 1_000).state, T0 + 2_000).state; // su C
    const r = completeReps(s, T0 + 5_000);
    expect(r.state).toBe(s);
    expect(r.events).toEqual([]);
  });

  it('REQ-RUN-09 completeReps su rest/transition/countdown: nessun effetto', () => {
    for (const kind of ['rest', 'transition', 'countdown'] as const) {
      const s = running([seg({ kind, durationMs: 9_000 }), A]);
      const r = completeReps(s, T0 + 1_000);
      expect(r.state).toBe(s);
      expect(r.events).toEqual([]);
    }
  });

  it('REQ-RUN-03 / REQ-RUN-09 completeReps su countdown/transition/rest con target reps (forma di compile): nessun effetto', () => {
    for (const kind of ['countdown', 'transition', 'rest'] as const) {
      const lead = seg({ kind, durationMs: 9_000, exerciseId: 'e', target: { reps: 10 } });
      const running_ = running([lead, A]);
      const r = completeReps(running_, T0 + 1_000);
      expect(r.state).toBe(running_);
      expect(r.events).toEqual([]);
      const p = pause(running_, T0 + 1_000).state;
      const rp = completeReps(p, T0 + 2_000);
      expect(rp.state).toBe(p);
      expect(rp.events).toEqual([]);
    }
  });

  it('REQ-RUN-09 completeReps su exercise senza target: nessun effetto', () => {
    const s = running([seg({ kind: 'exercise', durationMs: 9_000 }), A]);
    const r = completeReps(s, T0 + 1_000);
    expect(r.state).toBe(s);
    expect(r.events).toEqual([]);
  });

  it('REQ-RUN-09 completeReps conserva gli eventi del tick interno anche senza effetto', () => {
    const tl = [timed(5_000)];
    const s = running(tl);
    const r = completeReps(s, T0 + 2_500);
    expect(r).toEqual({
      state: { ...s, lastCountdownSecond: 3 },
      events: [cd(3)],
    });
  });

  it("REQ-RUN-09 completeReps sull'ultimo segmento a reps -> FINISHED completed true", () => {
    const s = running([A]);
    const r = completeReps(s, T0 + 4_000);
    expect(r).toEqual({
      state: base({ timeline: [A], status: 'finished', activeMsBeforeSegment: 4_000 }),
      events: [finished(true)],
    });
  });

  it('REQ-RUN-09 end in idle -> finished completed false', () => {
    const r = end(createEngine(TL), 5_000);
    expect(r).toEqual({
      state: { ...createEngine(TL), status: 'finished', endedEarly: true },
      events: [finished(false)],
    });
  });

  it('REQ-RUN-09 end in running -> finished, elapsed accumulato', () => {
    const r = end(running(), T0 + 4_000);
    expect(r).toEqual({
      state: base({ status: 'finished', endedEarly: true, activeMsBeforeSegment: 4_000 }),
      events: [finished(false)],
    });
  });

  it('REQ-RUN-09 end in paused -> finished, elapsed fino a pausedAt', () => {
    const r = end(paused(), T0 + 50_000);
    expect(r).toEqual({
      state: base({ status: 'finished', endedEarly: true, activeMsBeforeSegment: 4_000 }),
      events: [finished(false)],
    });
  });

  it('REQ-RUN-09 end a segmento già scaduto: tick interno prima, FINISHED completed true', () => {
    const r = end(running([A]), T0 + 20_000);
    expect(r.events).toEqual([cd(3), cd(2), cd(1), finished(true)]);
    expect(r.state.endedEarly).toBe(false);
  });
});

describe('REQ-RUN-10 avanzamento al ms esatto', () => {
  it("REQ-RUN-03 / REQ-RUN-04 / REQ-RUN-10 il segmento successivo parte all'istante esatto, non a now", () => {
    const s = running([reps(10_000), rest(5_000)]);
    const r = tick(s, T0 + 10_007);
    expect(r.state.index).toBe(1);
    expect(r.state.segmentStartAt).toBe(T0 + 10_000);
    expect(r.state.activeMsBeforeSegment).toBe(10_000);
  });

  it('REQ-RUN-03 / REQ-RUN-04 tick esattamente al confine avanza', () => {
    const r = tick(running([A, B]), T0 + 10_000);
    expect(r.state.index).toBe(1);
    expect(r.state.segmentStartAt).toBe(T0 + 10_000);
  });

  it('REQ-RUN-03 / REQ-RUN-04 tick 1 ms prima del confine non avanza', () => {
    const r = tick(running([A, B]), T0 + 9_999);
    expect(r.state.index).toBe(0);
  });

  it('REQ-RUN-10 tick senza novità restituisce lo stesso oggetto e nessun evento', () => {
    const s = running([A, B]);
    const r = tick(s, T0 + 1_000);
    expect(r.state).toBe(s);
    expect(r.events).toEqual([]);
  });

  it('REQ-RUN-10 tick con now precedente a segmentStartAt non cambia nulla', () => {
    const s = running([A, B]);
    const r = tick(s, T0 - 500);
    expect(r.state).toBe(s);
    expect(r.events).toEqual([]);
  });

  it('REQ-RUN-10 salto di 10 minuti in un tick: attraversa i segmenti necessari', () => {
    const tl = [reps(10_000), rest(5_000), timed(20_000), rest(5_000)];
    const r = tick(running(tl), T0 + 600_000);
    expect(r.state.status).toBe('finished');
    expect(r.state.activeMsBeforeSegment).toBe(40_000);
    expect(r.events).toEqual([
      cd(3),
      cd(2),
      cd(1),
      started(1, tl[1] as Segment),
      cd(3),
      cd(2),
      cd(1),
      started(2, tl[2] as Segment),
      cd(3),
      cd(2),
      cd(1),
      started(3, tl[3] as Segment),
      cd(3),
      cd(2),
      cd(1),
      finished(true),
    ]);
  });

  it('REQ-RUN-10 salto che si ferma a metà di un segmento intermedio', () => {
    const tl = [reps(10_000), rest(5_000), timed(20_000)];
    const r = tick(running(tl), T0 + 17_000);
    expect(r.state).toEqual(
      base({
        timeline: tl,
        index: 2,
        segmentStartAt: T0 + 15_000,
        activeMsBeforeSegment: 15_000,
      }),
    );
    expect(r.events).toEqual([
      cd(3),
      cd(2),
      cd(1),
      started(1, tl[1] as Segment),
      cd(3),
      cd(2),
      cd(1),
      started(2, tl[2] as Segment),
    ]);
  });

  it('REQ-AUD-01 FINISHED completed true una sola volta; tick successivi sono no-op', () => {
    const s = running([rest(2_000)]);
    const r = tick(s, T0 + 2_000);
    expect(r.events).toEqual([cd(1), finished(true)]);
    expect(r.state).toEqual({
      ...s,
      status: 'finished',
      segmentStartAt: T0 + 2_000,
      activeMsBeforeSegment: 2_000,
      lastCountdownSecond: null,
    });
    const again = tick(r.state, T0 + 99_000);
    expect(again.state).toBe(r.state);
    expect(again.events).toEqual([]);
  });

  it('REQ-WK-05 esecuzione senza interventi: workoutElapsed = durata pianificata', () => {
    const tl = [rest(3_000), reps(7_500), rest(1_000), timed(12_345)];
    let s = running(tl, 123);
    for (let t = 123; s.status === 'running'; t += 16) s = tick(s, t).state;
    expect(s.status).toBe('finished');
    expect(workoutElapsedMs(s, 10_000_000)).toBe(plannedDurationMs(tl));
    expect(s.endedEarly).toBe(false);
  });
});

describe('REQ-RUN-05 / REQ-RUN-06 avanzamento automatico tra fasi', () => {
  const TRANSITION = seg({
    kind: 'transition',
    durationMs: 5_000,
    exerciseId: 'e',
    target: { reps: 10 },
  });
  const EXERCISE = reps(10_000);
  const REST = seg({ kind: 'rest', durationMs: 30_000, exerciseId: 'e', target: { reps: 10 } });
  const NEXT = seg({
    kind: 'transition',
    durationMs: 5_000,
    exerciseId: 'e',
    target: { reps: 10 },
  });

  it('REQ-RUN-05 transizione -> esercizio: avanza da sola dopo il tempo configurato', () => {
    const tl = [TRANSITION, EXERCISE];
    const s = running(tl);
    expect(tick(s, T0 + 4_999).state.index).toBe(0);
    const r = tick(s, T0 + 5_003);
    expect(r).toEqual({
      state: base({
        timeline: tl,
        index: 1,
        segmentStartAt: T0 + 5_000,
        activeMsBeforeSegment: 5_000,
        lastCountdownSecond: null,
      }),
      events: [cd(3), cd(2), cd(1), started(1, EXERCISE)],
    });
  });

  it('REQ-RUN-06 riposo -> transizione: avanza da solo al termine del riposo', () => {
    const tl = [REST, NEXT];
    const s = running(tl);
    expect(tick(s, T0 + 29_999).state.index).toBe(0);
    const r = tick(s, T0 + 30_002);
    expect(r).toEqual({
      state: base({
        timeline: tl,
        index: 1,
        segmentStartAt: T0 + 30_000,
        activeMsBeforeSegment: 30_000,
        lastCountdownSecond: null,
      }),
      events: [cd(3), cd(2), cd(1), started(1, NEXT)],
    });
  });
});

describe('REQ-AUD-01 conto alla rovescia 3-2-1', () => {
  const tl = [reps(10_000), rest(6_000)];
  const expected: EngineEvent[] = [
    started(0, tl[0] as Segment),
    cd(3),
    cd(2),
    cd(1),
    started(1, tl[1] as Segment),
    cd(3),
    cd(2),
    cd(1),
    finished(true),
  ];
  const run = (step: number): EngineEvent[] => {
    const r0 = start(createEngine(tl), T0);
    const events = [...r0.events];
    let s = r0.state;
    for (let t = T0 + step; s.status === 'running'; t += step) {
      const r = tick(s, t);
      events.push(...r.events);
      s = r.state;
    }
    return events;
  };

  for (const step of [16, 1_000, 5_000]) {
    it(`REQ-AUD-01 tick ogni ${step} ms: stessi eventi nello stesso ordine`, () => {
      expect(run(step)).toEqual(expected);
    });
  }

  it('REQ-AUD-01 un solo tick finale: stessi eventi', () => {
    const r0 = start(createEngine(tl), T0);
    const r = tick(r0.state, T0 + 1_000_000);
    expect([...r0.events, ...r.events]).toEqual(expected);
  });

  it('REQ-AUD-01 ogni secondo emesso al massimo una volta (tick ripetuti)', () => {
    let s = running([reps(10_000)]);
    const all: EngineEvent[] = [];
    for (const dt of [7_000, 7_000, 7_100, 7_500, 8_000, 8_500, 8_500, 9_100, 9_100, 9_999]) {
      const r = tick(s, T0 + dt);
      all.push(...r.events);
      s = r.state;
    }
    expect(all).toEqual([cd(3), cd(2), cd(1)]);
  });

  it('REQ-AUD-01 soglie esatte: 3 a residuo 3000, 2 a 2000, 1 a 1000', () => {
    let s = running([reps(10_000)]);
    const out = (dt: number): EngineEvent[] => {
      const r = tick(s, T0 + dt);
      s = r.state;
      return r.events;
    };
    expect(out(6_999)).toEqual([]);
    expect(out(7_000)).toEqual([cd(3)]);
    expect(out(7_999)).toEqual([]);
    expect(out(8_000)).toEqual([cd(2)]);
    expect(out(8_999)).toEqual([]);
    expect(out(9_000)).toEqual([cd(1)]);
    expect(s.lastCountdownSecond).toBe(1);
  });

  it("REQ-AUD-01 lastCountdownSecond memorizza l'ultimo k emesso", () => {
    const r = tick(running([reps(10_000)]), T0 + 8_500);
    expect(r.events).toEqual([cd(3), cd(2)]);
    expect(r.state.lastCountdownSecond).toBe(2);
  });

  it('REQ-AUD-01 segmento di 1 s: solo "1", subito dopo SEGMENT_STARTED', () => {
    const r = start(createEngine([rest(1_000), A]), T0);
    expect(r.events).toEqual([started(0, rest(1_000)), cd(1)]);
    expect(r.state.lastCountdownSecond).toBe(1);
  });

  it('REQ-AUD-01 segmento di 2 s: "2" subito, "1" a 1 s, nessun "3"', () => {
    const r = start(createEngine([rest(2_000), A]), T0);
    expect(r.events).toEqual([started(0, rest(2_000)), cd(2)]);
    expect(tick(r.state, T0 + 999).events).toEqual([]);
    expect(tick(r.state, T0 + 1_000).events).toEqual([cd(1)]);
  });

  it('REQ-AUD-01 segmento di 1500 ms (ceil = 2): "2" subito, "1" a residuo 1000', () => {
    const r = start(createEngine([rest(1_500), A]), T0);
    expect(r.events).toEqual([started(0, rest(1_500)), cd(2)]);
    expect(tick(r.state, T0 + 500).events).toEqual([cd(1)]);
  });

  it('REQ-AUD-01 segmento di 3 s: "3" subito dopo SEGMENT_STARTED, poi 2 e 1', () => {
    const r = start(createEngine([rest(3_000)]), T0);
    expect(r.events).toEqual([started(0, rest(3_000)), cd(3)]);
    expect(tick(r.state, T0 + 3_000).events).toEqual([cd(2), cd(1), finished(true)]);
  });

  it('REQ-AUD-01 segmento di 2300 ms (ceil = 3): "3" subito, "2" a residuo 2000, "1" a 1000', () => {
    const tl = [rest(2_300)];
    const r = start(createEngine(tl), T0);
    expect(r.events).toEqual([started(0, tl[0] as Segment), cd(3)]);
    expect(r.state.lastCountdownSecond).toBe(3);
    const a = tick(r.state, T0 + 300);
    expect(a.events).toEqual([cd(2)]);
    const b = tick(a.state, T0 + 1_300);
    expect(b.events).toEqual([cd(1)]);
  });

  it('REQ-AUD-01 segmento di 1200 ms (ceil = 2): "2" subito, "1" a residuo 1000', () => {
    const tl = [rest(1_200)];
    const r = start(createEngine(tl), T0);
    expect(r.events).toEqual([started(0, tl[0] as Segment), cd(2)]);
    expect(tick(r.state, T0 + 200).events).toEqual([cd(1)]);
  });

  it('REQ-AUD-01 segmento di 3001 ms: parte senza countdown, "3" dopo 1 ms', () => {
    const s = start(createEngine([rest(3_001)]), T0);
    expect(s.events).toEqual([started(0, rest(3_001))]);
    expect(tick(s.state, T0 + 1).events).toEqual([cd(3)]);
  });

  it('REQ-AUD-01 il segmento successivo breve emette il countdown dopo il suo SEGMENT_STARTED', () => {
    const tl = [reps(4_000), rest(2_000), reps(4_000)];
    const r = tick(running(tl), T0 + 4_100);
    expect(r.events).toEqual([cd(3), cd(2), cd(1), started(1, tl[1] as Segment), cd(2)]);
  });

  it('REQ-AUD-01 restart in running azzera i secondi emessi: il conto riparte', () => {
    const s = tick(running([reps(10_000)]), T0 + 9_500).state;
    expect(s.lastCountdownSecond).toBe(1);
    const r = restartSegment(s, T0 + 9_600);
    expect(r.state.lastCountdownSecond).toBeNull();
    const again = tick(r.state, T0 + 9_600 + 7_000);
    expect(again.events).toEqual([cd(3)]);
  });

  it('REQ-AUD-01 restart in running di segmento corto: countdown dopo SEGMENT_STARTED', () => {
    const tl = [rest(2_000)];
    const s = tick(running(tl), T0 + 500).state;
    const r = restartSegment(s, T0 + 600);
    expect(r.events).toEqual([started(0, tl[0] as Segment), cd(2)]);
  });

  it('REQ-AUD-01 restart in pausa su segmento corto: countdown rimandato alla ripresa', () => {
    const tl = [rest(2_000)];
    const p = pause(running(tl), T0 + 100).state;
    const r = restartSegment(p, T0 + 200);
    expect(r.events).toEqual([started(0, tl[0] as Segment)]);
    const res = resume(r.state, T0 + 300);
    expect(res.events).toEqual([{ type: 'RESUMED' }]);
    expect(tick(res.state, T0 + 300).events).toEqual([cd(2)]);
  });

  it('REQ-AUD-01 skip in running verso un segmento corto: countdown dopo SEGMENT_STARTED', () => {
    const tl = [reps(10_000), rest(2_000)];
    const r = skip(running(tl), T0 + 100);
    expect(r.events).toEqual([started(1, tl[1] as Segment), cd(2)]);
  });

  it('REQ-AUD-01 skip in pausa verso un segmento corto: countdown rimandato', () => {
    const tl = [reps(10_000), rest(2_000)];
    const p = pause(running(tl), T0 + 100).state;
    const r = skip(p, T0 + 200);
    expect(r.events).toEqual([started(1, tl[1] as Segment)]);
    expect(r.state.lastCountdownSecond).toBeNull();
  });

  it('REQ-AUD-01 segmento a durata zero attraversato senza countdown', () => {
    const tl = [rest(1_000), rest(0), rest(1_000)];
    const r = tick(running(tl), T0 + 5_000);
    expect(r.events).toEqual([
      started(1, tl[1] as Segment),
      started(2, tl[2] as Segment),
      cd(1),
      finished(true),
    ]);
  });
});

describe('REQ-RUN-09 pausa e ripresa', () => {
  it('REQ-RUN-09 il tempo residuo non cambia durante la pausa', () => {
    const p = pause(running([A]), T0 + 4_000).state;
    const r = tick(p, T0 + 500_000);
    expect(r.state).toBe(p);
    expect(r.events).toEqual([]);
  });

  it('REQ-RUN-09 pausa/ripresa: il segmento dura esattamente quanto il tempo attivo', () => {
    const p = pause(running([A, B]), T0 + 4_000).state;
    const r = resume(p, T0 + 64_000).state;
    expect(r.segmentStartAt).toBe(T0 + 60_000);
    expect(tick(r, T0 + 69_999).state.index).toBe(0);
    expect(tick(r, T0 + 70_000).state.index).toBe(1);
  });

  it('REQ-RUN-09 pause attraversa prima i segmenti scaduti (tick interno)', () => {
    const tl = [reps(10_000), rest(5_000)];
    const r = pause(running(tl), T0 + 12_000);
    expect(r.events).toEqual([
      cd(3),
      cd(2),
      cd(1),
      started(1, tl[1] as Segment),
      cd(3),
      { type: 'PAUSED' },
    ]);
    expect(r.state).toEqual(
      base({
        timeline: tl,
        status: 'paused',
        index: 1,
        segmentStartAt: T0 + 10_000,
        pausedAt: T0 + 12_000,
        activeMsBeforeSegment: 10_000,
        lastCountdownSecond: 3,
      }),
    );
  });

  it('REQ-RUN-09 pause oltre la fine: FINISHED completed true senza PAUSED', () => {
    const r = pause(running([A]), T0 + 99_000);
    expect(r.state.status).toBe('finished');
    expect(r.events).toEqual([cd(3), cd(2), cd(1), finished(true)]);
  });

  it('REQ-RUN-09 resume con now precedente a pausedAt non sposta indietro', () => {
    const p = pause(running([A]), T0 + 4_000).state;
    expect(resume(p, T0 + 1_000).state.segmentStartAt).toBe(T0);
  });

  it('REQ-RUN-09 pause tiene pausedAt e un secondo pause è no-op', () => {
    const p = pause(running([A]), T0 + 4_000);
    const again = pause(p.state, T0 + 6_000);
    expect(again.state).toBe(p.state);
    expect(again.events).toEqual([]);
  });
});

describe('REQ-RUN-09 skip, restart, completeReps', () => {
  it('REQ-RUN-09 skip con tick interno: include gli eventi del tempo trascorso', () => {
    const tl = [reps(10_000), rest(5_000), timed(8_000)];
    const r = skip(running(tl), T0 + 12_000);
    expect(r.events).toEqual([
      cd(3),
      cd(2),
      cd(1),
      started(1, tl[1] as Segment),
      cd(3),
      started(2, tl[2] as Segment),
    ]);
    expect(r.state).toEqual(
      base({
        timeline: tl,
        index: 2,
        segmentStartAt: T0 + 12_000,
        activeMsBeforeSegment: 10_000 + 2_000,
      }),
    );
  });

  it('REQ-RUN-09 skip in running oltre la fine: solo tick, FINISHED completed true', () => {
    const r = skip(running([A]), T0 + 99_000);
    expect(r.events).toEqual([cd(3), cd(2), cd(1), finished(true)]);
    expect(r.state.activeMsBeforeSegment).toBe(10_000);
  });

  it('REQ-RUN-09 restart accumula il tempo già trascorso nel tempo attivo', () => {
    const r = restartSegment(running(), T0 + 4_000);
    expect(workoutElapsedMs(r.state, T0 + 4_000)).toBe(4_000);
    expect(workoutElapsedMs(r.state, T0 + 6_000)).toBe(6_000);
  });

  it('REQ-RUN-09 restart con tick interno oltre il segmento: riparte il segmento nuovo', () => {
    const tl = [reps(10_000), rest(5_000)];
    const r = restartSegment(running(tl), T0 + 12_000);
    expect(r.events).toEqual([
      cd(3),
      cd(2),
      cd(1),
      started(1, tl[1] as Segment),
      cd(3),
      started(1, tl[1] as Segment),
    ]);
    expect(r.state).toEqual(
      base({
        timeline: tl,
        index: 1,
        segmentStartAt: T0 + 12_000,
        activeMsBeforeSegment: 10_000 + 2_000,
      }),
    );
  });

  it("REQ-RUN-09 restart oltre la fine dell'ultimo segmento: FINISHED completed true", () => {
    const r = restartSegment(running([A]), T0 + 50_000);
    expect(r.events).toEqual([cd(3), cd(2), cd(1), finished(true)]);
  });

  it('REQ-RUN-09 completeReps oltre la fine: FINISHED completed true dal tick', () => {
    const r = completeReps(running([A]), T0 + 50_000);
    expect(r.events).toEqual([cd(3), cd(2), cd(1), finished(true)]);
  });

  it('REQ-RUN-09 completeReps dopo avanzamento interno a segmento a tempo: nessun effetto sul nuovo segmento', () => {
    const tl = [reps(2_000), timed(30_000)];
    const r = completeReps(running(tl), T0 + 2_500);
    expect(r.events).toEqual([cd(1), started(1, tl[1] as Segment)]);
    expect(r.state.index).toBe(1);
  });
});

describe('REQ-RUN-09 end', () => {
  it('REQ-RUN-09 end in running con countdown pendenti: li emette prima di FINISHED', () => {
    const r = end(running([reps(10_000)]), T0 + 8_500);
    expect(r.events).toEqual([cd(3), cd(2), finished(false)]);
    expect(r.state.activeMsBeforeSegment).toBe(8_500);
    expect(r.state.endedEarly).toBe(true);
  });

  it('REQ-RUN-09 FINISHED mai doppio: end dopo end è no-op', () => {
    const e = end(running(), T0 + 1_000);
    const again = end(e.state, T0 + 2_000);
    expect(again.state).toBe(e.state);
    expect(again.events).toEqual([]);
  });

  it('REQ-RUN-09 end in running a metà di un segmento successivo', () => {
    const tl = [reps(10_000), rest(5_000)];
    const r = end(running(tl), T0 + 12_000);
    expect(r.state.activeMsBeforeSegment).toBe(12_000);
    expect(r.events).toEqual([
      cd(3),
      cd(2),
      cd(1),
      started(1, tl[1] as Segment),
      cd(3),
      finished(false),
    ]);
  });
});

describe("REQ-AUD-01 / T-103 eventi nell'ordine reale", () => {
  it('REQ-AUD-01 start di un segmento da 10 s: solo SEGMENT_STARTED', () => {
    expect(start(createEngine(TL), T0).events).toEqual([started(0, A)]);
  });

  it('T-103 timeline vuota: start -> finished completed true', () => {
    const r = start(createEngine([]), T0);
    expect(r.state.status).toBe('finished');
    expect(r.events).toEqual([finished(true)]);
  });

  it('T-103 tick su timeline vuota in running è no-op', () => {
    const s = base({ timeline: [], index: 0 });
    const r = tick(s, T0 + 1);
    expect(r.state).toBe(s);
    expect(r.events).toEqual([]);
  });

  it('T-103 restart/skip/end su stato running con timeline vuota: nessun crash', () => {
    const s = base({ timeline: [], index: 0 });
    expect(restartSegment(s, T0).state).toBe(s);
    expect(skip(s, T0).state.status).toBe('finished');
    expect(end(s, T0).state.status).toBe('finished');
  });
});

describe('REQ-RUN-09 immutabilità e purezza (regola 8)', () => {
  it('REQ-RUN-09 nessuna azione muta lo stato di input', () => {
    const tl = deepFreeze([reps(4_000), rest(2_000), timed(6_000)]);
    const states = [
      deepFreeze(createEngine(tl)),
      deepFreeze(start(createEngine(tl), T0).state),
      deepFreeze(pause(start(createEngine(tl), T0).state, T0 + 1_000).state),
      deepFreeze(end(createEngine(tl), T0).state),
    ];
    const fns = [start, tick, pause, resume, skip, restartSegment, completeReps, end];
    for (const s of states) for (const fn of fns) expect(() => fn(s, T0 + 2_500)).not.toThrow();
  });

  it('REQ-RUN-09 stessi input, stessi output', () => {
    const s = running();
    expect(tick(s, T0 + 9_000)).toEqual(tick(s, T0 + 9_000));
  });

  it("REQ-RUN-09 un'azione ammessa restituisce un nuovo oggetto", () => {
    const s = running();
    expect(pause(s, T0 + 1).state).not.toBe(s);
    expect(s.status).toBe('running');
  });
});

describe('REQ-RUN-10 workoutElapsedMs con pause', () => {
  it('REQ-RUN-10 il tempo in pausa non conta', () => {
    const tl = [reps(10_000), rest(5_000)];
    let s = running(tl);
    s = pause(s, T0 + 4_000).state;
    expect(workoutElapsedMs(s, T0 + 100_000)).toBe(4_000);
    s = resume(s, T0 + 100_000).state;
    expect(workoutElapsedMs(s, T0 + 103_000)).toBe(7_000);
    s = tick(s, T0 + 106_000 + 5_000).state; // fine del primo segmento a +106000
    expect(s.index).toBe(1);
    expect(workoutElapsedMs(s, T0 + 111_000)).toBe(15_000);
  });
});

describe('T-103 regola 1 segmentElapsed e stati incoerenti (difesa)', () => {
  it('T-103 segmentElapsed vale 0 in idle e in finished, anche con now lontano', () => {
    expect(segmentElapsed(createEngine(TL), T0 + 5_000)).toBe(0);
    const f = { ...done(), segmentStartAt: T0 };
    expect(f.status).toBe('finished');
    expect(segmentElapsed(f, T0 + 5_000)).toBe(0);
  });

  it('T-103 segmentElapsed in running ignora un pausedAt residuo', () => {
    const s = base({ status: 'running', pausedAt: T0 + 1_000 });
    expect(segmentElapsed(s, T0 + 4_000)).toBe(4_000);
  });

  it('T-103 segmentElapsed in paused senza pausedAt ricade su now', () => {
    const s = base({ status: 'paused', pausedAt: null });
    expect(segmentElapsed(s, T0 + 4_000)).toBe(4_000);
  });

  it('T-103 resume di uno stato paused senza pausedAt non sposta segmentStartAt', () => {
    const s = base({ status: 'paused', pausedAt: null });
    expect(resume(s, T0 + 9_000)).toEqual({ state: base({}), events: [{ type: 'RESUMED' }] });
  });

  it("REQ-RUN-10 now all'indietro dopo skip in pausa: trascorso 0 e countdown dovuto emesso", () => {
    const tl = [reps(10_000), rest(2_000)];
    const p = skip(pause(running(tl), T0 + 100).state, T0 + 200).state;
    const r = resume(p, T0 + 5_000).state;
    expect(r.segmentStartAt).toBe(T0 + 5_000);
    expect(tick(r, T0 + 4_900)).toEqual({
      state: { ...r, lastCountdownSecond: 2 },
      events: [cd(2)],
    });
  });
});

describe("REQ-RUN-09 chiusura dell'ultimo segmento dopo un tick interno", () => {
  const tl = [reps(10_000), reps(5_000)];
  const expectedEvents: EngineEvent[] = [
    cd(3),
    cd(2),
    cd(1),
    started(1, tl[1] as Segment),
    cd(3),
    finished(true),
  ];
  const expectedState = (): EngineState =>
    base({
      timeline: tl,
      status: 'finished',
      index: 1,
      segmentStartAt: T0 + 10_000,
      activeMsBeforeSegment: 12_000,
    });

  it('REQ-RUN-09 skip dopo 12 s: eventi del tick interno e FINISHED completed true', () => {
    expect(skip(running(tl), T0 + 12_000)).toEqual({
      state: { ...expectedState(), skipped: [1] },
      events: expectedEvents,
    });
  });

  it('REQ-RUN-03 / REQ-RUN-09 completeReps dopo 12 s: eventi del tick interno e FINISHED completed true', () => {
    expect(completeReps(running(tl), T0 + 12_000)).toEqual({
      state: expectedState(),
      events: expectedEvents,
    });
  });
});

describe("REQ-RUN-10 pausa all'istante 0", () => {
  it('REQ-RUN-10 start, pause e resume con orologio che parte da 0: segmentStartAt si sposta', () => {
    const p = pause(start(createEngine(TL), 0).state, 0);
    expect(p.state.pausedAt).toBe(0);
    expect(resume(p.state, 5_000)).toEqual({
      state: base({ segmentStartAt: 5_000 }),
      events: [{ type: 'RESUMED' }],
    });
  });
});

describe('D-061 esercizi saltati', () => {
  it('REQ-RUN-15 D-061: skip di un esercizio lo segna, anche in pausa', () => {
    expect(skip(running(), T0 + 1_000).state.skipped).toEqual([0]);
    expect(skip(paused(), T0 + 5_000).state.skipped).toEqual([0]);
  });

  it('REQ-RUN-15 D-061: skip accumula solo gli esercizi, anche sull’ultimo segmento', () => {
    const atRest = skip(running(), T0 + 1_000).state;
    const atLast = skip(atRest, T0 + 2_000).state;
    expect(atLast.skipped).toEqual([0]);
    const over = skip(atLast, T0 + 3_000).state;
    expect(over.status).toBe('finished');
    expect(over.skipped).toEqual([0, 2]);
  });

  it('REQ-RUN-15 D-061: fine naturale, completeReps ed end non segnano nulla', () => {
    expect(tick(running(), T0 + 60_000).state.skipped).toEqual([]);
    expect(completeReps(running(), T0 + 1_000).state.skipped).toEqual([]);
    expect(end(running(), T0 + 1_000).state.skipped).toEqual([]);
  });

  it('REQ-RUN-15 D-061: skip segna il segmento corrente dopo il tick interno', () => {
    // Il primo esercizio e il riposo sono già scaduti: Salta riguarda il terzo segmento.
    expect(skip(running(), T0 + 16_000).state.skipped).toEqual([2]);
  });

  it('REQ-RUN-15 D-061: Salta poi Termina conserva l’esercizio saltato, in corsa e in pausa', () => {
    const afterSkip = skip(running(), T0 + 1_000).state;
    expect(end(afterSkip, T0 + 2_000).state.skipped).toEqual([0]);
    expect(end(pause(afterSkip, T0 + 2_000).state, T0 + 3_000).state.skipped).toEqual([0]);
  });
});
