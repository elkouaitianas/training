import type { Segment } from '../compiler';
import type { EngineEvent, EngineState, Result } from './types';

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

/** Tempo trascorso nel segmento corrente, limitato a [0, durationMs] (regola 1). */
export function segmentElapsed(s: EngineState, now: number): number {
  const segment = s.timeline[s.index];
  if (!segment || s.status === 'idle' || s.status === 'finished') return 0;
  const reference = s.status === 'paused' && s.pausedAt !== null ? s.pausedAt : now;
  return clamp(reference - s.segmentStartAt, 0, segment.durationMs);
}

/** Stato iniziale: nessun effetto collaterale, status "idle". */
export function createEngine(timeline: Segment[]): EngineState {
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

/** Avanza lo stato running fino a `now`, attraversando i segmenti necessari. */
function advance(s: EngineState, now: number): Result {
  if (s.status !== 'running') return noop(s);
  let state = s;
  const events: EngineEvent[] = [];
  for (;;) {
    const segment = state.timeline[state.index];
    if (!segment) return { state, events };
    const elapsed = Math.max(now - state.segmentStartAt, 0);
    if (elapsed >= segment.durationMs) {
      const cd = countdownEvents(segment, 0, state.lastCountdownSecond);
      events.push(...cd.events);
      const closedAt = state.segmentStartAt + segment.durationMs;
      const activeMsBeforeSegment = state.activeMsBeforeSegment + segment.durationMs;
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
      state = {
        ...state,
        index: state.index + 1,
        segmentStartAt: closedAt,
        activeMsBeforeSegment,
        lastCountdownSecond: null,
      };
      events.push({ type: 'SEGMENT_STARTED', index: state.index, segment: next });
      continue;
    }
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
  const running: EngineState = {
    ...s,
    status: 'running',
    index: 0,
    segmentStartAt: now,
    pausedAt: null,
    activeMsBeforeSegment: 0,
    lastCountdownSecond: null,
  };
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
function closeCurrent(s: EngineState, now: number, prior: EngineEvent[]): Result {
  const elapsed = segmentElapsed(s, now);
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
  const moved: EngineState = {
    ...s,
    index: s.index + 1,
    segmentStartAt: now,
    pausedAt: s.status === 'paused' ? now : null,
    activeMsBeforeSegment,
    lastCountdownSecond: null,
  };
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
  const restarted: EngineState = {
    ...base,
    segmentStartAt: now,
    pausedAt: base.status === 'paused' ? now : null,
    activeMsBeforeSegment: base.activeMsBeforeSegment + segmentElapsed(base, now),
    lastCountdownSecond: null,
  };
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
