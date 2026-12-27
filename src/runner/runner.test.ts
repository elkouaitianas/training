import { compile, plannedDurationMs, type Segment } from '../domain/compiler';
import type { Catalog, Exercise, Step, Workout } from '../domain/model';
import { validateWorkout } from '../domain/model';
import type { EngineEvent } from '../domain/engine';
import { createFeedback, DEFAULT_FEEDBACK_SETTINGS, type Feedback } from '../feedback';
import { systemClock } from '../platform';
import { createRunner, defaultRunnerDeps, type RunnerDeps } from './runner';

const exercise = (id: string, secondsPerRep: number): Exercise => ({
  id,
  name: id,
  spokenName: id,
  description: 'd',
  muscles: ['m'],
  instructions: ['i'],
  commonErrors: ['e'],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep,
  animation: { poses: {}, cycle: [], repsPerCycle: 1, mat: false, focus: [] },
});

export const catalog: Catalog = {
  squat: exercise('squat', 2),
  plank: exercise('plank', 2),
};

export const reps = (exerciseId: string, n: number): Step => ({
  kind: 'reps',
  exerciseId,
  reps: n,
});
export const time = (exerciseId: string, s: number): Step => ({
  kind: 'time',
  exerciseId,
  seconds: s,
});

/** Workout valido compilato con `compile` (forma reale della timeline). */
export function timelineOf(
  steps: Step[],
  opts: { rounds?: number; restBetweenRoundsSec?: number; blocks?: number } = {},
): Segment[] {
  const workout: Workout = {
    id: 'w',
    name: 'W',
    description: 'd',
    categories: ['full-body'],
    level: 'principiante',
    equipment: 'nessuna',
    countdownSec: 3,
    transitionSec: 5,
    blocks: Array.from({ length: opts.blocks ?? 1 }, () => ({
      rounds: opts.rounds ?? 1,
      steps,
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: opts.restBetweenRoundsSec ?? 0,
    })),
  };
  const problems = validateWorkout(workout, catalog);
  if (problems.length > 0) throw new Error(`workout non valido: ${problems.join('; ')}`);
  return compile(workout, catalog);
}

export interface Harness {
  deps: RunnerDeps;
  /** Istante corrente dell'orologio finto. */
  time: { now: number };
  /** Registro ordinato delle chiamate alle dipendenze. */
  log: string[];
  /** Eventi ricevuti da `feedback.handle`, nell'ordine. */
  events: EngineEvent[];
  /** Istante di ricezione di ogni evento. */
  eventTimes: number[];
  feedback: Feedback & {
    unlock: ReturnType<typeof vi.fn>;
    handle: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  };
  wakeLock: {
    acquire: ReturnType<typeof vi.fn>;
    release: ReturnType<typeof vi.fn>;
    active: boolean;
  };
  fullscreen: { enter: ReturnType<typeof vi.fn>; exit: ReturnType<typeof vi.fn> };
  /** Numero di frame in coda. */
  pendingFrames(): number;
  /** Fa avanzare l'orologio di `dt` ms ed esegue il frame in coda (se c'è). */
  frame(dt: number): boolean;
  cancelFrame: ReturnType<typeof vi.fn>;
  requestFrame: ReturnType<typeof vi.fn>;
  /** Simula il cambio di visibilità. */
  setHidden(hidden: boolean): void;
  visibilityListeners(): number;
  /** Quante volte `onVisibilityChange` è stato chiamato. */
  subscribeCount(): number;
  /** Quante volte è stata chiamata la funzione che toglie l'iscrizione. */
  unsubscribeCount(): number;
  /** Ultimo callback di visibilità registrato (anche se già tolto). */
  lastVisibilityCallback(): (hidden: boolean) => void;
}

export function createHarness(): Harness {
  const time = { now: 1000 };
  const log: string[] = [];
  const events: EngineEvent[] = [];
  const eventTimes: number[] = [];
  const frames = new Map<number, () => void>();
  let nextId = 1;
  const visibility = new Set<(hidden: boolean) => void>();
  let subscribed = 0;
  let unsubscribed = 0;
  let lastVisibility: (hidden: boolean) => void = () => undefined;

  const feedback = {
    unlock: vi.fn(() => {
      log.push('unlock');
      return Promise.resolve();
    }),
    handle: vi.fn((batch: readonly EngineEvent[]) => {
      log.push('handle');
      for (const event of batch) {
        events.push(event);
        eventTimes.push(time.now);
      }
    }),
    stop: vi.fn(() => {
      log.push('stop');
    }),
  };
  const wakeLock = {
    active: false,
    acquire: vi.fn(() => {
      log.push('acquire');
      return Promise.resolve();
    }),
    release: vi.fn(() => {
      log.push('release');
      return Promise.resolve();
    }),
  };
  const fullscreen = {
    enter: vi.fn(() => {
      log.push('enter');
      return Promise.resolve();
    }),
    exit: vi.fn(() => {
      log.push('exit');
      return Promise.resolve();
    }),
  };
  const requestFrame = vi.fn((cb: () => void) => {
    const id = nextId++;
    frames.set(id, cb);
    return id;
  });
  const cancelFrame = vi.fn((id: number) => {
    frames.delete(id);
  });

  const deps: RunnerDeps = {
    clock: { now: () => time.now },
    feedback,
    wakeLock,
    fullscreen,
    onVisibilityChange: (cb) => {
      subscribed++;
      visibility.add(cb);
      lastVisibility = cb;
      return () => {
        unsubscribed++;
        visibility.delete(cb);
      };
    },
    requestFrame,
    cancelFrame,
  };

  return {
    deps,
    time,
    log,
    events,
    eventTimes,
    feedback,
    wakeLock,
    fullscreen,
    requestFrame,
    cancelFrame,
    pendingFrames: () => frames.size,
    frame(dt) {
      time.now += dt;
      const entry = [...frames.entries()][0];
      if (!entry) return false;
      frames.delete(entry[0]);
      entry[1]();
      return true;
    },
    setHidden(hidden) {
      for (const cb of [...visibility]) cb(hidden);
    },
    visibilityListeners: () => visibility.size,
    subscribeCount: () => subscribed,
    unsubscribeCount: () => unsubscribed,
    lastVisibilityCallback: () => lastVisibility,
  };
}

import {
  completeReps as engineCompleteReps,
  createEngine,
  pause as enginePause,
  restartSegment as engineRestartSegment,
  resume as engineResume,
  skip as engineSkip,
  start as engineStart,
  tick as engineTick,
  type EngineState,
  type Result,
} from '../domain/engine';

/** Limite dei cicli dei test: un errore del runner fa fallire il test e non lo blocca. */
const MAX_LOOPS = 500_000;
function guardLoop(loops: number): void {
  if (loops > MAX_LOOPS) throw new Error(`ciclo oltre ${MAX_LOOPS} iterazioni`);
}

/** Frame irregolari attorno a 16,67 ms (± 3 ms), deterministici. */
function jitter(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return 16.67 + ((s % 6001) - 3000) / 1000;
  };
}

describe('REQ-RUN-04 passaggio al segmento successivo (esercizi a tempo)', () => {
  it('il segmento successivo è segnalato entro un frame dal limite (<= 100 ms)', () => {
    const timeline = timelineOf([time('plank', 20), time('squat', 15)]);
    const h = createHarness();
    const runner = createRunner(timeline, h.deps);
    const t0 = h.time.now;
    runner.start();
    const next = jitter(3);
    for (let loops = 0; runner.getSnapshot().state.status !== 'finished'; loops++) {
      guardLoop(loops);
      h.frame(next());
    }
    let boundary = t0;
    const started = h.events.flatMap((e, i) =>
      e.type === 'SEGMENT_STARTED' ? [[e, i] as const] : [],
    );
    expect(started.map(([e]) => (e.type === 'SEGMENT_STARTED' ? e.index : -1))).toEqual(
      timeline.map((_, i) => i),
    );
    for (const [e, i] of started) {
      if (e.type !== 'SEGMENT_STARTED') continue;
      const delay = (h.eventTimes[i] ?? Infinity) - boundary;
      expect(delay).toBeGreaterThanOrEqual(0);
      expect(delay).toBeLessThanOrEqual(20);
      boundary += e.segment.durationMs;
    }
  });
});

describe('REQ-RUN-03 passaggio al segmento successivo (esercizi a ripetizioni)', () => {
  it('un esercizio a ripetizioni passa al successivo entro un frame dal limite', () => {
    const timeline = timelineOf([reps('squat', 6), reps('squat', 4)]);
    const h = createHarness();
    const runner = createRunner(timeline, h.deps);
    const t0 = h.time.now;
    runner.start();
    const next = jitter(8);
    for (let loops = 0; runner.getSnapshot().state.status !== 'finished'; loops++) {
      guardLoop(loops);
      h.frame(next());
    }
    let boundary = t0;
    h.events.forEach((e, i) => {
      if (e.type !== 'SEGMENT_STARTED') return;
      const delay = (h.eventTimes[i] ?? Infinity) - boundary;
      expect(delay).toBeGreaterThanOrEqual(0);
      expect(delay).toBeLessThanOrEqual(20);
      boundary += e.segment.durationMs;
    });
    expect(boundary - t0).toBe(plannedDurationMs(timeline));
  });

  it('REQ-RUN-03: completeReps chiude subito un esercizio a ripetizioni', () => {
    const timeline = timelineOf([reps('squat', 10), time('plank', 10)]);
    const h = createHarness();
    const runner = createRunner(timeline, h.deps);
    runner.start();
    for (let i = 0; i < 400; i++) {
      h.frame(16.67);
      const seg = runner.getSnapshot().segment;
      if (seg?.kind === 'exercise') break;
    }
    expect(runner.getSnapshot().segment?.target).toEqual({ reps: 10 });
    h.frame(1000);
    const before = h.events.length;
    const indexBefore = runner.getSnapshot().state.index;
    runner.completeReps();
    const snap = runner.getSnapshot();
    expect(snap.state.index).toBe(indexBefore + 1);
    expect(snap.segment?.kind).toBe('transition');
    expect(h.events.slice(before)[0]).toMatchObject({ type: 'SEGMENT_STARTED' });
    expect(h.eventTimes[before]).toBe(h.time.now);
  });

  it('REQ-RUN-03: completeReps non chiude un esercizio a tempo', () => {
    const timeline = timelineOf([time('plank', 10)]);
    const h = createHarness();
    const runner = createRunner(timeline, h.deps);
    runner.start();
    h.frame(3000 + 100);
    const before = runner.getSnapshot();
    expect(before.segment?.kind).toBe('exercise');
    runner.completeReps();
    expect(runner.getSnapshot().segment).toBe(before.segment);
  });
});

describe('REQ-RUN-10 tempo esatto', () => {
  it('30 min con frame irregolari e 50 pause/riprese: scarto 0 ms', () => {
    // 30 minuti di lavoro a tempo: 30 giri da 60 s (3 s di preparazione e 57 s di lavoro).
    const timeline = timelineOf([time('plank', 57)], { rounds: 15, blocks: 2 });
    const planned = plannedDurationMs(timeline);
    const h = createHarness();
    const runner = createRunner(timeline, h.deps);
    runner.start();
    const next = jitter(404);
    let seed = 7;
    const rnd = (max: number): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed % max;
    };
    let pauses = 0;
    let frames = 0;
    for (let loops = 0; runner.getSnapshot().state.status !== 'finished'; loops++) {
      guardLoop(loops);
      h.frame(next());
      frames++;
      const state = runner.getSnapshot().state;
      if (state.status === 'running' && frames % 2150 === 0 && pauses < 50) {
        runner.pause();
        pauses++;
        const lastRemaining = runner.getSnapshot().remainingMs;
        expect(h.pendingFrames()).toBe(0);
        h.time.now += 1 + rnd(90000);
        runner.resume();
        expect(runner.getSnapshot().remainingMs).toBeCloseTo(lastRemaining, 6);
      }
    }
    expect(pauses).toBe(50);
    const final = runner.getSnapshot();
    expect(final.state.endedEarly).toBe(false);
    expect(final.workoutElapsedMs).toBe(planned);
    expect(final.workoutElapsedMs - planned).toBe(0);
  });

  it('REQ-RUN-10: un orologio che torna indietro non fa diminuire il tempo', () => {
    const timeline = timelineOf([time('plank', 20)]);
    const h = createHarness();
    const runner = createRunner(timeline, h.deps);
    runner.start();
    h.frame(5000);
    const a = runner.getSnapshot();
    h.time.now -= 3000;
    h.frame(0);
    const b = runner.getSnapshot();
    expect(b.workoutElapsedMs).toBe(a.workoutElapsedMs);
    expect(b.remainingMs).toBe(a.remainingMs);
    // Il tempo riprende da dove era arrivato: il ritorno dell'orologio non è recuperato.
    h.frame(1000); // l'orologio è ancora indietro di 2000 ms
    expect(runner.getSnapshot().workoutElapsedMs).toBe(a.workoutElapsedMs);
    h.frame(2000); // l'orologio ha raggiunto di nuovo l'ultimo istante letto
    expect(runner.getSnapshot().workoutElapsedMs).toBe(a.workoutElapsedMs);
    h.frame(1000);
    expect(runner.getSnapshot().workoutElapsedMs).toBe(a.workoutElapsedMs + 1000);
  });

  it('REQ-RUN-10: le azioni usano lo stesso istante monotono', () => {
    const timeline = timelineOf([time('plank', 20)]);
    const h = createHarness();
    const runner = createRunner(timeline, h.deps);
    runner.start();
    h.frame(5000);
    const a = runner.getSnapshot().workoutElapsedMs;
    h.time.now -= 4000;
    runner.pause();
    expect(runner.getSnapshot().workoutElapsedMs).toBe(a);
    h.time.now += 100000;
    runner.resume();
    expect(runner.getSnapshot().workoutElapsedMs).toBe(a);
  });

  it('REQ-RUN-10: un orologio con valori negativi non altera il tempo', () => {
    const timeline = timelineOf([time('plank', 20)]);
    const h = createHarness();
    h.time.now = -500;
    const runner = createRunner(timeline, h.deps);
    runner.start();
    h.frame(1000);
    expect(runner.getSnapshot().workoutElapsedMs).toBe(1000);
  });
});

describe('REQ-RUN-14 visibilità', () => {
  it('hidden in running mette in pausa; al ritorno visibile resta in pausa e il tempo non cambia', () => {
    const timeline = timelineOf([time('plank', 30)]);
    const h = createHarness();
    const runner = createRunner(timeline, h.deps);
    runner.start();
    h.frame(5000);
    const remaining = runner.getSnapshot().remainingMs;
    h.setHidden(true);
    expect(runner.getSnapshot().state.status).toBe('paused');
    expect(h.pendingFrames()).toBe(0);
    h.time.now += 60000;
    h.setHidden(false);
    expect(runner.getSnapshot().state.status).toBe('paused');
    expect(h.pendingFrames()).toBe(0);
    expect(runner.getSnapshot().remainingMs).toBe(remaining);
    runner.resume();
    expect(runner.getSnapshot().remainingMs).toBe(remaining);
    expect(h.pendingFrames()).toBe(1);
  });

  it('REQ-RUN-14: hidden senza allenamento in corso non cambia nulla', () => {
    const timeline = timelineOf([time('plank', 30)]);
    const h = createHarness();
    const runner = createRunner(timeline, h.deps);
    const idle = runner.getSnapshot();
    h.setHidden(true);
    expect(runner.getSnapshot()).toBe(idle);
    runner.start();
    runner.pause();
    const paused = runner.getSnapshot();
    h.setHidden(true);
    expect(runner.getSnapshot()).toBe(paused);
    expect(h.events.filter((e) => e.type === 'PAUSED')).toHaveLength(1);
  });

  it('REQ-RUN-14: hidden con visibility=false non mette in pausa', () => {
    const timeline = timelineOf([time('plank', 30)]);
    const h = createHarness();
    const runner = createRunner(timeline, h.deps);
    runner.start();
    h.setHidden(false);
    expect(runner.getSnapshot().state.status).toBe('running');
  });

  it('REQ-RUN-14: dopo dispose un callback di visibilità tardivo non agisce', () => {
    const timeline = timelineOf([time('plank', 30)]);
    const h = createHarness();
    const runner = createRunner(timeline, h.deps);
    runner.start();
    const late = h.lastVisibilityCallback();
    runner.dispose();
    const snap = runner.getSnapshot();
    late(true);
    expect(runner.getSnapshot()).toBe(snap);
    expect(runner.getSnapshot().state.status).toBe('running');
  });

  it('REQ-RUN-14: nessuna iscrizione prima di start; una sola dopo start', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    expect(h.visibilityListeners()).toBe(0);
    expect(h.subscribeCount()).toBe(0);
    runner.start();
    expect(h.visibilityListeners()).toBe(1);
    runner.start();
    expect(h.subscribeCount()).toBe(1);
  });

  it('REQ-RUN-14: un runner mai avviato non lascia listener, nemmeno dopo dispose', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    runner.dispose();
    runner.start();
    expect(h.subscribeCount()).toBe(0);
    expect(h.visibilityListeners()).toBe(0);
  });

  it('REQ-RUN-14: nessun listener dopo dispose', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    runner.start();
    runner.dispose();
    expect(h.visibilityListeners()).toBe(0);
  });

  it("REQ-RUN-14: l'iscrizione è tolta alla fine (naturale o con end), non in pausa", () => {
    const h = createHarness();
    const natural = createRunner(timelineOf([time('plank', 5)]), h.deps);
    natural.start();
    h.frame(1000);
    natural.pause();
    expect(h.visibilityListeners()).toBe(1);
    natural.resume();
    h.frame(20000);
    expect(natural.getSnapshot().state.status).toBe('finished');
    expect(h.visibilityListeners()).toBe(0);
    natural.dispose();
    expect(h.unsubscribeCount()).toBe(1);
    const h2 = createHarness();
    const ended = createRunner(timelineOf([time('plank', 30)]), h2.deps);
    ended.start();
    ended.end();
    expect(h2.visibilityListeners()).toBe(0);
  });

  it('REQ-RUN-14: timeline vuota: nessun listener a fine start', () => {
    const h = createHarness();
    const runner = createRunner([], h.deps);
    runner.start();
    expect(h.visibilityListeners()).toBe(0);
  });
});

describe('Eventi verso feedback', () => {
  it('REQ-AUD-01: feedback.handle riceve tutti gli eventi, in ordine, una volta sola', () => {
    const timeline = timelineOf([reps('squat', 5), time('plank', 8)], {
      rounds: 2,
      restBetweenRoundsSec: 4,
    });
    const h = createHarness();
    const runner = createRunner(timeline, h.deps);
    // Esecuzione diretta del motore sugli stessi istanti.
    let direct: EngineState = createEngine(timeline);
    const expected: EngineEvent[] = [];
    let last = Number.NEGATIVE_INFINITY;
    const step = (fn: (s: EngineState, now: number) => Result): void => {
      last = Math.max(last, h.time.now);
      const r = fn(direct, last);
      direct = r.state;
      expected.push(...r.events);
    };
    runner.start();
    step(engineStart);
    const next = jitter(21);
    let n = 0;
    for (let loops = 0; runner.getSnapshot().state.status !== 'finished'; loops++) {
      guardLoop(loops);
      n++;
      if (n === 100) {
        runner.pause();
        step(enginePause);
        h.time.now += 5000;
        runner.resume();
        step(engineResume);
      } else if (n === 200) {
        runner.skip();
        step(engineSkip);
      } else if (n === 300) {
        runner.restartSegment();
        step(engineRestartSegment);
      } else if (n === 400) {
        runner.completeReps();
        step(engineCompleteReps);
      } else {
        h.frame(next());
        step(engineTick);
      }
    }
    expect(h.events).toEqual(expected);
    expect(h.events.filter((e) => e.type === 'FINISHED')).toHaveLength(1);
    expect(h.events.length).toBeGreaterThan(10);
  });

  it('REQ-AUD-01: end passa FINISHED con completed false', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    runner.start();
    h.frame(1000);
    runner.end();
    expect(h.events.at(-1)).toEqual({ type: 'FINISHED', completed: false });
    expect(runner.getSnapshot().state.endedEarly).toBe(true);
  });

  it('REQ-AUD-01: feedback.handle non è chiamato senza eventi', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    runner.start();
    h.frame(1000);
    const calls = h.feedback.handle.mock.calls.length;
    h.frame(16);
    expect(h.feedback.handle.mock.calls.length).toBe(calls);
  });
});

describe('REQ-RUN-03 / REQ-RUN-04 ciclo dei frame', () => {
  it('nessun frame in idle; un frame in coda in running; nessuno in pausa e a fine', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 5)]), h.deps);
    expect(h.pendingFrames()).toBe(0);
    runner.start();
    expect(h.pendingFrames()).toBe(1);
    h.frame(100);
    expect(h.pendingFrames()).toBe(1);
    expect(h.requestFrame).toHaveBeenCalledTimes(2);
    runner.pause();
    expect(h.pendingFrames()).toBe(0);
    expect(h.cancelFrame).toHaveBeenCalledTimes(1);
    runner.pause(); // già in pausa: nessuna nuova richiesta e nessuna annullamento
    expect(h.cancelFrame).toHaveBeenCalledTimes(1);
    runner.resume();
    expect(h.pendingFrames()).toBe(1);
    h.frame(20000);
    expect(runner.getSnapshot().state.status).toBe('finished');
    expect(h.pendingFrames()).toBe(0);
  });

  it('le azioni in running non accodano un secondo frame', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    runner.start();
    runner.restartSegment();
    runner.skip();
    expect(h.pendingFrames()).toBe(1);
    expect(h.requestFrame).toHaveBeenCalledTimes(1);
  });

  it('un frame già accodato non agisce dopo dispose', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    runner.start();
    const captured = h.requestFrame.mock.calls[0]?.[0] as () => void;
    runner.dispose();
    const snap = runner.getSnapshot();
    h.time.now += 1000;
    captured();
    expect(runner.getSnapshot()).toBe(snap);
    expect(h.requestFrame).toHaveBeenCalledTimes(1);
  });
});

describe('Errori dei segnali (feedback) non fermano il workout', () => {
  /** Esegue lo stesso scenario con e senza errori e confronta gli esiti. */
  function scenario(throwing: boolean) {
    const h = createHarness();
    if (throwing) {
      h.feedback.unlock.mockImplementation(() => {
        throw new Error('unlock');
      });
      h.feedback.handle.mockImplementation(() => {
        throw new Error('handle');
      });
      h.feedback.stop.mockImplementation(() => {
        throw new Error('stop');
      });
    }
    const timeline = timelineOf([reps('squat', 3), time('plank', 6)]);
    const runner = createRunner(timeline, h.deps);
    const notified: string[] = [];
    runner.subscribe(() => notified.push(runner.getSnapshot().state.status));
    runner.start();
    const frames: number[] = [];
    const statuses: string[] = [];
    let n = 0;
    for (let loops = 0; runner.getSnapshot().state.status !== 'finished'; loops++) {
      guardLoop(loops);
      n++;
      h.frame(16.67);
      if (n === 50) runner.pause();
      if (n === 51) runner.resume();
      if (n === 300) runner.skip();
      frames.push(h.pendingFrames());
      const s = runner.getSnapshot();
      statuses.push(`${s.state.status}:${s.state.index}:${s.remainingMs}`);
    }
    runner.dispose();
    return {
      final: runner.getSnapshot(),
      frames,
      statuses,
      notified,
      requested: h.requestFrame.mock.calls.length,
      handleCalls: h.feedback.handle.mock.calls.length,
      release: h.wakeLock.release.mock.calls.length,
      exit: h.fullscreen.exit.mock.calls.length,
      stop: h.feedback.stop.mock.calls.length,
    };
  }

  it('REQ-RUN-10 (T-404 istr. 6b): eccezioni sincrone di unlock, handle e stop: esito identico al caso senza errore', () => {
    const ok = scenario(false);
    const bad = scenario(true);
    expect(bad.final).toEqual(ok.final);
    expect(bad.frames).toEqual(ok.frames);
    expect(bad.statuses).toEqual(ok.statuses);
    expect(bad.notified).toEqual(ok.notified);
    expect(bad.requested).toBe(ok.requested);
    expect(bad.handleCalls).toBe(ok.handleCalls);
    // una volta alla fine, una volta al dispose
    expect(bad.release).toBe(2);
    expect(bad.exit).toBe(2);
    expect(bad.stop).toBe(1);
    expect([bad.release, bad.exit, bad.stop]).toEqual([ok.release, ok.exit, ok.stop]);
    expect(ok.handleCalls).toBeGreaterThan(5);
  });

  it('REQ-RUN-10 (T-404 istr. 6b): se handle lancia, il motore, release ed exit proseguono comunque', () => {
    const h = createHarness();
    h.feedback.handle.mockImplementation(() => {
      throw new Error('voce');
    });
    const runner = createRunner(timelineOf([time('plank', 5)]), h.deps);
    runner.start();
    expect(runner.getSnapshot().state.status).toBe('running');
    expect(h.pendingFrames()).toBe(1);
    h.frame(20000);
    expect(runner.getSnapshot().state.status).toBe('finished');
    expect(h.wakeLock.release).toHaveBeenCalledTimes(1);
    expect(h.fullscreen.exit).toHaveBeenCalledTimes(1);
  });

  it('REQ-RUN-10 (T-404 istr. 6b): se stop lancia, dispose completa comunque (rilascio, iscrizione, frame)', () => {
    const h = createHarness();
    h.feedback.stop.mockImplementation(() => {
      throw new Error('stop');
    });
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    runner.start();
    expect(() => runner.dispose()).not.toThrow();
    expect(h.wakeLock.release).toHaveBeenCalledTimes(1);
    expect(h.fullscreen.exit).toHaveBeenCalledTimes(1);
    expect(h.pendingFrames()).toBe(0);
    expect(h.visibilityListeners()).toBe(0);
  });
});

describe('REQ-RUN-11 / REQ-RUN-12 piattaforma', () => {
  it("start: unlock, enter, acquire nell'ordine, prima del motore, senza attendere", () => {
    const h = createHarness();
    h.feedback.unlock.mockImplementation(() => {
      h.log.push('unlock');
      return new Promise<void>(() => undefined); // non si risolve mai
    });
    h.fullscreen.enter.mockImplementation(() => {
      h.log.push('enter');
      return new Promise<void>(() => undefined);
    });
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    runner.start();
    expect(h.log).toEqual(['unlock', 'enter', 'acquire', 'handle']);
    expect(runner.getSnapshot().state.status).toBe('running');
    expect(h.wakeLock.acquire).toHaveBeenCalledTimes(1);
    expect(h.fullscreen.enter).toHaveBeenCalledTimes(1);
    expect(h.feedback.unlock).toHaveBeenCalledTimes(1);
  });

  it('REQ-RUN-12: il rifiuto delle API non cambia lo stato (Promise rifiutate)', async () => {
    const h = createHarness();
    h.feedback.unlock.mockImplementation(() => Promise.reject(new Error('no audio')));
    h.fullscreen.enter.mockImplementation(() => Promise.reject(new Error('no fs')));
    h.wakeLock.acquire.mockImplementation(() => Promise.reject(new Error('no wl')));
    h.wakeLock.release.mockImplementation(() => Promise.reject(new Error('no wl')));
    h.fullscreen.exit.mockImplementation(() => Promise.reject(new Error('no fs')));
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    const runner = createRunner(timelineOf([time('plank', 5)]), h.deps);
    runner.start();
    expect(runner.getSnapshot().state.status).toBe('running');
    h.frame(20000);
    expect(runner.getSnapshot().state.status).toBe('finished');
    runner.dispose();
    await new Promise((resolve) => setTimeout(resolve, 10));
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });

  it('REQ-RUN-12: ogni Promise delle API di piattaforma è intercettata con catch', () => {
    const h = createHarness();
    const spies: ReturnType<typeof vi.spyOn>[] = [];
    const rejecting = (): Promise<void> => {
      const p = Promise.reject<void>(new Error('rifiuto'));
      spies.push(vi.spyOn(p, 'catch'));
      return p;
    };
    h.feedback.unlock.mockImplementation(rejecting);
    h.fullscreen.enter.mockImplementation(rejecting);
    h.wakeLock.acquire.mockImplementation(rejecting);
    h.wakeLock.release.mockImplementation(rejecting);
    h.fullscreen.exit.mockImplementation(rejecting);
    const runner = createRunner(timelineOf([time('plank', 5)]), h.deps);
    runner.start();
    expect(spies).toHaveLength(3);
    runner.end();
    expect(spies).toHaveLength(5);
    for (const spy of spies) expect(spy).toHaveBeenCalledTimes(1);
  });

  it('REQ-RUN-11: un errore sincrono delle API non ferma il workout', () => {
    const h = createHarness();
    h.feedback.unlock.mockImplementation(() => {
      throw new Error('sync');
    });
    h.fullscreen.enter.mockImplementation(() => {
      throw new Error('sync');
    });
    h.wakeLock.acquire.mockImplementation(() => {
      throw new Error('sync');
    });
    h.wakeLock.release.mockImplementation(() => {
      throw new Error('sync');
    });
    h.fullscreen.exit.mockImplementation(() => {
      throw new Error('sync');
    });
    const runner = createRunner(timelineOf([time('plank', 5)]), h.deps);
    runner.start();
    expect(runner.getSnapshot().state.status).toBe('running');
    expect(h.wakeLock.acquire).toHaveBeenCalledTimes(1);
    h.frame(20000);
    expect(runner.getSnapshot().state.status).toBe('finished');
    expect(h.wakeLock.release).toHaveBeenCalledTimes(1);
    expect(h.fullscreen.exit).toHaveBeenCalledTimes(1);
    runner.dispose();
  });

  it('REQ-RUN-11 / REQ-RUN-12: alla fine naturale release ed exit una volta, senza stop', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 5)]), h.deps);
    runner.start();
    expect(h.wakeLock.release).not.toHaveBeenCalled();
    expect(h.fullscreen.exit).not.toHaveBeenCalled();
    h.frame(20000);
    expect(h.wakeLock.release).toHaveBeenCalledTimes(1);
    expect(h.fullscreen.exit).toHaveBeenCalledTimes(1);
    expect(h.feedback.stop).not.toHaveBeenCalled();
    // l'ultimo handle (FINISHED) precede release ed exit
    const iHandle = h.log.lastIndexOf('handle');
    expect(h.log.indexOf('release')).toBeGreaterThan(iHandle);
    expect(h.log.indexOf('exit')).toBeGreaterThan(iHandle);
    runner.end();
    expect(h.wakeLock.release).toHaveBeenCalledTimes(1);
    expect(h.fullscreen.exit).toHaveBeenCalledTimes(1);
  });

  it('REQ-RUN-11 / REQ-RUN-12: end rilascia le risorse', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    runner.start();
    runner.end();
    expect(h.wakeLock.release).toHaveBeenCalledTimes(1);
    expect(h.fullscreen.exit).toHaveBeenCalledTimes(1);
    expect(h.feedback.stop).not.toHaveBeenCalled();
  });

  it('REQ-RUN-11 / REQ-RUN-12: dispose rilascia, ferma il feedback e annulla il frame', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    runner.start();
    runner.dispose();
    expect(h.wakeLock.release).toHaveBeenCalledTimes(1);
    expect(h.fullscreen.exit).toHaveBeenCalledTimes(1);
    expect(h.feedback.stop).toHaveBeenCalledTimes(1);
    expect(h.cancelFrame).toHaveBeenCalledTimes(1);
    expect(h.pendingFrames()).toBe(0);
    runner.dispose();
    expect(h.wakeLock.release).toHaveBeenCalledTimes(1);
    expect(h.feedback.stop).toHaveBeenCalledTimes(1);
  });

  it('dispose senza frame in coda non chiama cancelFrame', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    runner.dispose();
    expect(h.cancelFrame).not.toHaveBeenCalled();
  });

  it("dispose prima dell'inizio: start non fa nulla", () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    runner.dispose();
    runner.start();
    expect(runner.getSnapshot().state.status).toBe('idle');
    expect(h.feedback.unlock).not.toHaveBeenCalled();
    expect(h.wakeLock.acquire).not.toHaveBeenCalled();
    expect(h.fullscreen.enter).not.toHaveBeenCalled();
  });

  it('dopo dispose le azioni non fanno nulla', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30), time('plank', 30)]), h.deps);
    runner.start();
    h.frame(5000);
    runner.dispose();
    const snap = runner.getSnapshot();
    const handled = h.feedback.handle.mock.calls.length;
    runner.pause();
    runner.resume();
    runner.skip();
    runner.restartSegment();
    runner.completeReps();
    runner.end();
    expect(runner.getSnapshot()).toBe(snap);
    expect(h.feedback.handle.mock.calls.length).toBe(handled);
    expect(h.pendingFrames()).toBe(0);
  });

  it('start due volte: le API sono chiamate una sola volta', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    runner.start();
    runner.start();
    expect(h.feedback.unlock).toHaveBeenCalledTimes(1);
    expect(h.fullscreen.enter).toHaveBeenCalledTimes(1);
    expect(h.wakeLock.acquire).toHaveBeenCalledTimes(1);
  });

  it('timeline vuota: start finisce subito e rilascia le risorse', () => {
    const h = createHarness();
    const runner = createRunner([], h.deps);
    runner.start();
    expect(runner.getSnapshot().state.status).toBe('finished');
    expect(runner.getSnapshot().currentRound).toBe(0);
    expect(h.events).toEqual([{ type: 'FINISHED', completed: true }]);
    expect(h.wakeLock.release).toHaveBeenCalledTimes(1);
    expect(h.pendingFrames()).toBe(0);
  });
});

describe('REQ-RUN-09 snapshot e iscritti', () => {
  it("un iscritto aggiunto durante l'avviso è chiamato dal cambio successivo, non da quello in corso", () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    const late = vi.fn();
    let added = false;
    runner.subscribe(() => {
      if (added) return;
      added = true;
      runner.subscribe(late);
    });
    runner.start();
    expect(late).not.toHaveBeenCalled();
    h.frame(100);
    expect(late).toHaveBeenCalledTimes(1);
  });

  it('getSnapshot è stabile in idle, in pausa e a fine; cambia a ogni frame in running', () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 5)]), h.deps);
    const idle = runner.getSnapshot();
    expect(runner.getSnapshot()).toBe(idle);
    expect(idle.state.status).toBe('idle');
    expect(idle.segment?.kind).toBe('countdown');
    runner.start();
    const running = runner.getSnapshot();
    expect(running).not.toBe(idle);
    h.frame(100);
    const next = runner.getSnapshot();
    expect(next).not.toBe(running);
    expect(next.remainingMs).toBe(running.remainingMs - 100);
    expect(next.workoutElapsedMs).toBe(100);
    expect(next.segmentProgress).toBeCloseTo(100 / 3000, 10);
    expect(next.currentRound).toBe(1);
    runner.pause();
    const paused = runner.getSnapshot();
    h.time.now += 5000;
    runner.pause();
    expect(runner.getSnapshot()).toBe(paused);
    runner.completeReps();
    expect(runner.getSnapshot()).toBe(paused);
    runner.resume();
    h.frame(100000);
    const done = runner.getSnapshot();
    expect(done.state.status).toBe('finished');
    expect(done.segment).toBeNull();
    expect(done.segmentProgress).toBe(1);
    expect(done.remainingMs).toBe(0);
    runner.end();
    expect(runner.getSnapshot()).toBe(done);
  });

  it("gli iscritti sono avvisati a ogni cambio e non dopo l'annullamento", () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    const a = vi.fn();
    const b = vi.fn();
    const offA = runner.subscribe(a);
    runner.subscribe(b);
    runner.start();
    expect(a).toHaveBeenCalledTimes(1);
    h.frame(100);
    expect(a).toHaveBeenCalledTimes(2);
    offA();
    h.frame(100);
    expect(a).toHaveBeenCalledTimes(2);
    expect(b).toHaveBeenCalledTimes(3);
    runner.pause();
    expect(b).toHaveBeenCalledTimes(4);
    runner.pause(); // nessun cambiamento
    expect(b).toHaveBeenCalledTimes(4);
  });

  it("uno snapshot è già aggiornato quando l'iscritto è avvisato", () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    const seen: string[] = [];
    runner.subscribe(() => seen.push(runner.getSnapshot().state.status));
    runner.start();
    runner.pause();
    runner.resume();
    runner.end();
    expect(seen).toEqual(['running', 'paused', 'running', 'finished']);
  });

  it("un iscritto che si toglie durante l'avviso non rompe gli altri", () => {
    const h = createHarness();
    const runner = createRunner(timelineOf([time('plank', 30)]), h.deps);
    const b = vi.fn();
    const offA = runner.subscribe(() => offA());
    runner.subscribe(b);
    runner.start();
    expect(b).toHaveBeenCalledTimes(1);
  });
});

describe('defaultRunnerDeps', () => {
  it('usa orologio di sistema, piattaforma reale e requestAnimationFrame', () => {
    const raf = vi.fn(() => 42);
    const caf = vi.fn();
    vi.stubGlobal('requestAnimationFrame', raf);
    vi.stubGlobal('cancelAnimationFrame', caf);
    try {
      const h = createHarness();
      const deps = defaultRunnerDeps(h.feedback);
      expect(deps.feedback).toBe(h.feedback);
      expect(deps.clock).toBe(systemClock);
      const cb = (): void => undefined;
      expect(deps.requestFrame(cb)).toBe(42);
      expect(raf).toHaveBeenCalledWith(cb);
      deps.cancelFrame(42);
      expect(caf).toHaveBeenCalledWith(42);
      const seen: boolean[] = [];
      const off = deps.onVisibilityChange((hidden) => seen.push(hidden));
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      off();
      document.dispatchEvent(new Event('visibilitychange'));
      expect(seen).toEqual([true, false]);
      expect(typeof deps.wakeLock.acquire).toBe('function');
      expect(typeof deps.fullscreen.enter).toBe('function');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('REQ-AUD-06 REQ-ANI-04 il ritmo riceve lo stesso tempo della schermata', () => {
  it('a ogni fotogramma, in pausa e alla ripresa; un errore non ferma il cronometro', () => {
    const h = createHarness();
    const follow = vi.fn<NonNullable<Feedback['follow']>>(() => {
      throw new Error('audio rotto');
    });
    h.deps.feedback.follow = follow;
    const runner = createRunner(timelineOf([reps('squat', 4)]), h.deps);
    runner.start();
    h.frame(3000);
    h.frame(1000);
    const snapshot = runner.getSnapshot();
    expect(follow).toHaveBeenLastCalledWith({
      status: 'running',
      index: 1,
      segment: snapshot.segment,
      elapsedMs: 1000,
    });
    expect(snapshot.remainingMs).toBe(snapshot.segment!.durationMs - 1000);
    runner.pause();
    expect(follow).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'paused', elapsedMs: 1000 }),
    );
    h.time.now += 5000;
    runner.resume();
    expect(follow).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'running', elapsedMs: 1000 }),
    );
    runner.end();
    expect(follow).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'finished' }));
  });
});

describe('T-931: serie contate dal Coach', () => {
  const coachRunner = () => {
    const h = createHarness();
    const follow = vi.fn();
    h.feedback.follow = follow;
    const runner = createRunner(timelineOf([reps('squat', 3), reps('plank', 3)]), h.deps, [
      'squat',
    ]);
    runner.start();
    h.frame(3000);
    return { h, runner, follow };
  };

  it('in attesa la voce tace; a serie aperta segue le ripetizioni', () => {
    const { h, runner, follow } = coachRunner();
    expect(follow).toHaveBeenLastCalledWith(expect.objectContaining({ segment: null }));
    runner.coachReady();
    h.time.now += 6000;
    runner.coachRep();
    expect(follow).toHaveBeenLastCalledWith(
      expect.objectContaining({ elapsedMs: 2000, segment: runner.getSnapshot().segment }),
    );
    expect(runner.getSnapshot()).toMatchObject({ remainingMs: 4000, workoutElapsedMs: 9000 });
    runner.coachRep();
    runner.coachLost();
    expect(runner.getSnapshot().state.coach?.lost).toBe(true);
    runner.coachReady();
    h.time.now += 5000;
    runner.coachStill();
    expect(runner.getSnapshot().state.index).toBe(2);
  });

  it('"rinuncia" arriva al motore; dopo dispose nessun ingresso ha effetto', () => {
    const { h, runner } = coachRunner();
    runner.coachGiveUp();
    expect(runner.getSnapshot().state.coach?.phase).toBeNull();
    expect(h.events.slice(-2)).toMatchObject([
      { type: 'SEGMENT_STARTED', index: 1 },
      { type: 'COACH_TIMED' },
    ]);
    runner.dispose();
    const state = runner.getSnapshot().state;
    runner.coachReady();
    expect(runner.getSnapshot().state).toBe(state);
  });
});

describe('T-931: la frase sul passaggio a tempo non è interrotta dal conto', () => {
  const spoken = (rhythm: 'count' | 'last') => {
    const h = createHarness();
    const words: string[] = [];
    const n = rhythm === 'count' ? 10 : 3;
    const feedback = createFeedback({
      catalog,
      getSettings: () => ({ ...DEFAULT_FEEDBACK_SETTINGS, rhythm }),
      sound: { play: () => undefined, unlock: () => Promise.resolve() },
      haptics: { vibrate: () => undefined },
      voice: { speak: (text) => words.push(text), cancel: () => words.push('<stop>') },
    });
    const timeline = timelineOf([reps('squat', n), reps('squat', n)]);
    const runner = createRunner(timeline, { ...h.deps, feedback }, ['squat']);
    runner.start();
    h.frame(3000);
    return { h, runner, words };
  };

  it.each(['count', 'last'] as const)('voce "%s": dopo la frase parla dalla seconda', (rhythm) => {
    const { h, words } = spoken(rhythm);
    words.length = 0;
    h.frame(40_000);
    h.frame(100);
    expect(words).toEqual(['A tempo: non ti conto']);
    h.frame(1900);
    expect(words).toEqual(['A tempo: non ti conto', rhythm === 'count' ? '9' : 'due']);
  });

  it('"Coach spento" resta intero; "ricomincia" dopo torna al conto intero', () => {
    const { h, runner, words } = spoken('count');
    runner.coachGiveUp();
    runner.skip();
    h.frame(5000);
    words.length = 0;
    runner.coachGiveUp();
    h.frame(100);
    expect(words).toEqual(['Coach spento']);
    runner.restartSegment();
    expect(words.at(-1)).toBe('10');
  });
});

describe('T-935: fine allenamento e pausa dopo il passaggio a tempo', () => {
  const setup = (steps: Step[]) => {
    const h = createHarness();
    const follow = vi.fn();
    h.feedback.follow = follow;
    const runner = createRunner(timelineOf(steps), h.deps, ['squat']);
    runner.start();
    h.frame(3000);
    return { h, runner, follow };
  };

  it('l’ultima serie passata a tempo finisce: la voce segue anche la fine', () => {
    const { h, runner, follow } = setup([reps('squat', 3)]);
    runner.coachGiveUp();
    h.frame(20_000);
    expect(runner.getSnapshot().state.status).toBe('finished');
    expect(follow).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'finished', segment: null }),
    );
  });

  it('pausa e ripresa subito dopo la frase: la prima ripetizione resta zitta', () => {
    const { h, runner, follow } = setup([reps('squat', 3)]);
    runner.coachGiveUp();
    runner.pause();
    runner.resume();
    h.frame(100);
    expect(follow).toHaveBeenLastCalledWith(expect.objectContaining({ segment: null }));
    h.frame(2000);
    expect(follow).toHaveBeenLastCalledWith(
      expect.objectContaining({ segment: runner.getSnapshot().segment }),
    );
    expect(follow.mock.lastCall![0]).not.toHaveProperty('counted');
  });

  it('dice al feedback se la serie aspetta il via e se l’esercizio non è contato', () => {
    const { h, runner } = setup([reps('squat', 3), reps('plank', 3)]);
    const last = () => h.feedback.handle.mock.lastCall!;
    expect(last()[1]).toEqual({ waiting: true });
    runner.coachReady();
    expect(follow(runner)).toBe('set');
    runner.coachRep();
    runner.coachRep();
    runner.coachRep();
    // La transizione verso un esercizio non contato.
    expect(last()[0]).toContainEqual(expect.objectContaining({ type: 'SEGMENT_STARTED' }));
    expect(last()[1]).toEqual({ untracked: true });
    h.frame(5000);
    expect(last()).toHaveLength(1);
  });
  const follow = (runner: ReturnType<typeof createRunner>) =>
    runner.getSnapshot().state.coach?.phase;

  it('segmentRun cresce a ogni partenza, anche con lo stesso indice', () => {
    const { runner } = setup([reps('squat', 3)]);
    const before = runner.getSnapshot().segmentRun!;
    runner.restartSegment();
    expect(runner.getSnapshot().segmentRun).toBe(before + 1);
    runner.pause();
    runner.resume();
    expect(runner.getSnapshot().segmentRun).toBe(before + 1);
  });
});

describe('T-935: che cosa sa il feedback del Coach', () => {
  const setup = (steps: Step[], counted: string[]) => {
    const h = createHarness();
    const follow = vi.fn();
    h.feedback.follow = follow;
    const runner = createRunner(timelineOf(steps), h.deps, counted);
    runner.start();
    h.frame(3000);
    return { h, runner, follow };
  };

  it('senza Coach nessun secondo argomento', () => {
    const { h } = setup([reps('squat', 3)], []);
    for (const call of h.feedback.handle.mock.calls) expect(call).toHaveLength(1);
  });

  it('serie aperta: il conto è della serie contata', () => {
    const { runner, follow } = setup([reps('squat', 3)], ['squat']);
    runner.coachReady();
    expect(follow).toHaveBeenLastCalledWith(expect.objectContaining({ counted: true }));
  });

  it('un esercizio contato ma a tempo non è contato', () => {
    const { h, runner } = setup([reps('plank', 3), time('squat', 5)], ['squat']);
    runner.skip();
    expect(h.feedback.handle.mock.lastCall![1]).toEqual({ untracked: true });
  });

  it('dopo due passaggi a tempo non si parla più di conto', () => {
    const { h, runner } = setup([reps('squat', 3), reps('squat', 3), reps('plank', 3)], ['squat']);
    runner.coachGiveUp();
    runner.skip();
    h.frame(5000);
    runner.coachGiveUp();
    runner.skip();
    expect(h.feedback.handle.mock.lastCall!).toHaveLength(1);
  });
});
