import type { Segment } from '../compiler';
import type { CoachState, EngineEvent, EngineState, Result } from './types';

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

/** Attesa massima di "pronto" prima di passare a tempo. */
const WAIT_MS = 40_000;
/** Senza ripetizioni per questo tempo, la serie si chiude incompleta. */
const IDLE_MS = 20_000;
/** Tempo minimo dall'ultima ripetizione perché "persona ferma" chiuda la serie. */
const STILL_MS = 5_000;
/** Serie di fila a tempo che spengono il Coach. */
const MAX_FALLBACKS = 2;

/** Tempo nel segmento al quale succede qualcosa: fine, o per il Coach scadenza. */
function limitMs(s: EngineState, segment: Segment): number {
  if (s.coach?.phase === 'waiting') return WAIT_MS;
  if (s.coach?.phase === 'set') return s.coach.lastRepMs + IDLE_MS;
  return segment.durationMs;
}

/** Tempo trascorso nel segmento corrente, limitato a [0, limite] (regola 1). */
export function segmentElapsed(s: EngineState, now: number): number {
  const segment = s.timeline[s.index];
  if (!segment || s.status === 'idle' || s.status === 'finished') return 0;
  const reference = s.status === 'paused' && s.pausedAt !== null ? s.pausedAt : now;
  return clamp(reference - s.segmentStartAt, 0, limitMs(s, segment));
}

/** Stato iniziale: nessun effetto collaterale, status "idle". */
export function createEngine(timeline: Segment[], counted: readonly string[] = []): EngineState {
  return {
    status: 'idle',
    timeline,
    index: 0,
    segmentStartAt: 0,
    pausedAt: null,
    activeMsBeforeSegment: 0,
    endedEarly: false,
    skipped: [],
    lastCountdownSecond: null,
    ...(counted.length > 0 && {
      coach: {
        counted,
        phase: null,
        reps: 0,
        lastRepMs: 0,
        lost: false,
        fallbacks: [],
        incomplete: [],
      },
    }),
  };
}

const noop = (state: EngineState): Result => ({ state, events: [] });

/**
 * Eventi COUNTDOWN_SECOND dovuti dato il tempo residuo (regola 3). Restituisce
 * anche il nuovo ultimo k emesso.
 */
function countdownEvents(
  segment: Segment,
  remaining: number,
  last: number | null,
): { events: EngineEvent[]; last: number | null } {
  const events: EngineEvent[] = [];
  const maxK = Math.ceil(segment.durationMs / 1000);
  let lastEmitted = last;
  for (const k of [3, 2, 1] as const) {
    if (k > maxK || remaining > k * 1000) continue;
    if (lastEmitted !== null && k >= lastEmitted) continue;
    events.push({ type: 'COUNTDOWN_SECOND', secondsLeft: k });
    lastEmitted = k;
  }
  return { events, last: lastEmitted };
}

const withCoach = (s: EngineState, coach: Partial<CoachState>): EngineState => ({
  ...s,
  coach: { ...s.coach!, ...coach },
});

/** Prepara il Coach per il segmento corrente appena (ri)partito. */
function enter(s: EngineState): EngineState {
  if (!s.coach) return s;
  const segment = s.timeline[s.index]!;
  const counted =
    s.coach.fallbacks.length < MAX_FALLBACKS &&
    segment.kind === 'exercise' &&
    segment.target !== undefined &&
    'reps' in segment.target &&
    s.coach.counted.includes(segment.exerciseId!);
  return withCoach(s, { phase: counted ? 'waiting' : null, reps: 0, lastRepMs: 0, lost: false });
}

/** La serie corrente riparte da `at` a tempo, come senza Coach. */
function toTimed(s: EngineState, at: number, spentMs: number): Result {
  // Una serie ricominciata vale una volta sola.
  const before = s.coach!.fallbacks;
  const fallbacks = before.includes(s.index) ? before : [...before, s.index];
  const events: EngineEvent[] = [
    { type: 'SEGMENT_STARTED', index: s.index, segment: s.timeline[s.index]! },
    { type: fallbacks.length === MAX_FALLBACKS ? 'COACH_OFF' : 'COACH_TIMED' },
  ];
  return {
    state: {
      ...withCoach(s, { phase: null, fallbacks }),
      segmentStartAt: at,
      activeMsBeforeSegment: s.activeMsBeforeSegment + spentMs,
    },
    events,
  };
}

/** Una serie contata chiusa senza passare a tempo interrompe la fila. */
const closeCounted = (s: EngineState): EngineState =>
  s.coach?.phase === 'set' ? withCoach(s, { fallbacks: [] }) : s;

/** Avanza lo stato running fino a `now`, attraversando i segmenti necessari. */
function advance(s: EngineState, now: number): Result {
  if (s.status !== 'running') return noop(s);
  let state = s;
  const events: EngineEvent[] = [];
  for (;;) {
    const segment = state.timeline[state.index];
    if (!segment) return { state, events };
    const elapsed = Math.max(now - state.segmentStartAt, 0);
    const limit = limitMs(state, segment);
    const phase = state.coach?.phase;
    if (elapsed >= limit) {
      if (phase === 'waiting') {
        const timed = toTimed(state, state.segmentStartAt + limit, limit);
        state = timed.state;
        events.push(...timed.events);
        continue;
      }
      if (phase === 'set') {
        state = closeCounted(state);
        state = withCoach(state, { incomplete: [...state.coach!.incomplete, state.index] });
      } else {
        events.push(...countdownEvents(segment, 0, state.lastCountdownSecond).events);
      }
      const closedAt = state.segmentStartAt + limit;
      const activeMsBeforeSegment = state.activeMsBeforeSegment + limit;
      const next = state.timeline[state.index + 1];
      if (!next) {
        events.push({ type: 'FINISHED', completed: true });
        return {
          state: {
            ...state,
            status: 'finished',
            segmentStartAt: closedAt,
            pausedAt: null,
            activeMsBeforeSegment,
            lastCountdownSecond: null,
          },
          events,
        };
      }
      state = enter({
        ...state,
        index: state.index + 1,
        segmentStartAt: closedAt,
        activeMsBeforeSegment,
        lastCountdownSecond: null,
      });
      events.push({ type: 'SEGMENT_STARTED', index: state.index, segment: next });
      continue;
    }
    // Attesa e serie aperta non hanno un conto alla rovescia.
    if (phase) return { state, events };
    const cd = countdownEvents(segment, segment.durationMs - elapsed, state.lastCountdownSecond);
    if (cd.events.length > 0) {
      events.push(...cd.events);
      state = { ...state, lastCountdownSecond: cd.last };
    }
    return { state, events };
  }
}

export function start(s: EngineState, now: number): Result {
  if (s.status !== 'idle') return noop(s);
  const first = s.timeline[0];
  if (!first) {
    return {
      state: { ...s, status: 'finished' },
      events: [{ type: 'FINISHED', completed: true }],
    };
  }
  const running = enter({
    ...s,
    status: 'running',
    index: 0,
    segmentStartAt: now,
    pausedAt: null,
    activeMsBeforeSegment: 0,
    lastCountdownSecond: null,
  });
  const started: EngineEvent = { type: 'SEGMENT_STARTED', index: 0, segment: first };
  const tail = advance(running, now);
  return { state: tail.state, events: [started, ...tail.events] };
}

export function tick(s: EngineState, now: number): Result {
  return advance(s, now);
}

export function pause(s: EngineState, now: number): Result {
  if (s.status !== 'running') return noop(s);
  const t = advance(s, now);
  if (t.state.status !== 'running') return t;
  return {
    state: { ...t.state, status: 'paused', pausedAt: now },
    events: [...t.events, { type: 'PAUSED' }],
  };
}

export function resume(s: EngineState, now: number): Result {
  if (s.status !== 'paused') return noop(s);
  const pausedFor = Math.max(now - (s.pausedAt ?? now), 0);
  return {
    state: {
      ...s,
      status: 'running',
      segmentStartAt: s.segmentStartAt + pausedFor,
      pausedAt: null,
    },
    events: [{ type: 'RESUMED' }],
  };
}

/** Stato con il segmento corrente segnato come saltato, se è un esercizio (D-061). */
function markSkipped(s: EngineState): EngineState {
  if (s.timeline[s.index]?.kind !== 'exercise') return s;
  return { ...s, skipped: [...s.skipped, s.index] };
}

/** Chiude il segmento corrente (skip / completeReps) su uno stato già avanzato. */
function closeCurrent(open: EngineState, now: number, prior: EngineEvent[]): Result {
  // Il tempo va letto prima: dipende dalla fase del Coach.
  const elapsed = segmentElapsed(open, now);
  const s = closeCounted(open);
  const activeMsBeforeSegment = s.activeMsBeforeSegment + elapsed;
  const next = s.timeline[s.index + 1];
  if (!next) {
    return {
      state: {
        ...s,
        status: 'finished',
        pausedAt: null,
        activeMsBeforeSegment,
        lastCountdownSecond: null,
      },
      events: [...prior, { type: 'FINISHED', completed: true }],
    };
  }
  const moved = enter({
    ...s,
    index: s.index + 1,
    segmentStartAt: now,
    pausedAt: s.status === 'paused' ? now : null,
    activeMsBeforeSegment,
    lastCountdownSecond: null,
  });
  const started: EngineEvent = { type: 'SEGMENT_STARTED', index: moved.index, segment: next };
  if (s.status === 'paused') return { state: moved, events: [...prior, started] };
  const tail = advance(moved, now);
  return { state: tail.state, events: [...prior, started, ...tail.events] };
}

export function skip(s: EngineState, now: number): Result {
  if (s.status === 'running') {
    const t = advance(s, now);
    if (t.state.status !== 'running') return t;
    return closeCurrent(markSkipped(t.state), now, t.events);
  }
  if (s.status === 'paused') return closeCurrent(markSkipped(s), now, []);
  return noop(s);
}

export function completeReps(s: EngineState, now: number): Result {
  if (s.status !== 'running') return noop(s);
  const t = advance(s, now);
  if (t.state.status !== 'running') return t;
  const segment = t.state.timeline[t.state.index];
  if (segment?.kind !== 'exercise' || !segment.target || !('reps' in segment.target)) return t;
  return closeCurrent(t.state, now, t.events);
}

export function restartSegment(s: EngineState, now: number): Result {
  if (s.status !== 'running' && s.status !== 'paused') return noop(s);
  let base = s;
  let prior: EngineEvent[] = [];
  if (s.status === 'running') {
    const t = advance(s, now);
    if (t.state.status !== 'running') return t;
    base = t.state;
    prior = t.events;
  }
  const segment = base.timeline[base.index];
  if (!segment) return noop(s);
  const restarted = enter({
    ...base,
    segmentStartAt: now,
    pausedAt: base.status === 'paused' ? now : null,
    activeMsBeforeSegment: base.activeMsBeforeSegment + segmentElapsed(base, now),
    lastCountdownSecond: null,
  });
  const started: EngineEvent = { type: 'SEGMENT_STARTED', index: restarted.index, segment };
  if (base.status === 'paused') return { state: restarted, events: [started] };
  const tail = advance(restarted, now);
  return { state: tail.state, events: [...prior, started, ...tail.events] };
}

export function end(s: EngineState, now: number): Result {
  if (s.status === 'finished') return noop(s);
  const finish = (state: EngineState, prior: EngineEvent[]): Result => ({
    state: {
      ...state,
      status: 'finished',
      pausedAt: null,
      activeMsBeforeSegment: state.activeMsBeforeSegment + segmentElapsed(state, now),
      endedEarly: true,
      lastCountdownSecond: null,
    },
    events: [...prior, { type: 'FINISHED', completed: false }],
  });
  if (s.status === 'running') {
    const t = advance(s, now);
    if (t.state.status !== 'running') return t;
    return finish(t.state, t.events);
  }
  return finish(s, []);
}

/**
 * Ingresso del Coach: avanza fino a `now`, poi agisce solo in esecuzione e nella fase indicata.
 * In pausa o fuori serie l'ingresso non conta.
 */
function coachInput(
  s: EngineState,
  now: number,
  phases: readonly CoachState['phase'][],
  act: (state: EngineState, elapsed: number) => Result,
): Result {
  const t = advance(s, now);
  if (t.state.status !== 'running' || !t.state.coach || !phases.includes(t.state.coach.phase)) {
    return t;
  }
  const result = act(t.state, segmentElapsed(t.state, now));
  return { state: result.state, events: [...t.events, ...result.events] };
}

/** La persona è in posizione: da qui le ripetizioni valgono. */
export function coachReady(s: EngineState, now: number): Result {
  return coachInput(s, now, ['waiting', 'set'], (state, elapsed) => {
    const { phase, lost } = state.coach!;
    if (phase === 'set') return noop(lost ? withCoach(state, { lost: false }) : state);
    return noop(withCoach(state, { phase: 'set', lastRepMs: elapsed }));
  });
}

export function coachRep(s: EngineState, now: number): Result {
  return coachInput(s, now, ['set'], (state, elapsed) => {
    const reps = state.coach!.reps + 1;
    const counted = withCoach(state, { reps, lastRepMs: elapsed, lost: false });
    const target = (state.timeline[state.index]!.target as { reps: number }).reps;
    return reps < target ? noop(counted) : closeCurrent(counted, now, []);
  });
}

/** Persona ferma da 5 s: se manca una sola ripetizione la serie è completa. */
export function coachStill(s: EngineState, now: number): Result {
  return coachInput(s, now, ['set'], (state, elapsed) => {
    const { reps, lastRepMs, lost } = state.coach!;
    const target = (state.timeline[state.index]!.target as { reps: number }).reps;
    const done = !lost && reps > 0 && reps === target - 1 && elapsed - lastRepMs >= STILL_MS;
    return done ? closeCurrent(state, now, []) : noop(state);
  });
}

/** La persona è uscita dall'inquadratura. Il conto resta e le scadenze continuano. */
export function coachLost(s: EngineState, now: number): Result {
  return coachInput(s, now, ['set'], (state) =>
    noop(state.coach!.lost ? state : withCoach(state, { lost: true })),
  );
}

/** Il Coach rinuncia: la stessa serie riparte a tempo, dall'inizio. */
export function coachGiveUp(s: EngineState, now: number): Result {
  return coachInput(s, now, ['waiting', 'set'], (state, elapsed) => toTimed(state, now, elapsed));
}
