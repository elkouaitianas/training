import type { Segment } from '../compiler';
import { segmentElapsed } from './engine';
import type { EngineState } from './types';

/** Millisecondi residui nel segmento corrente (0 in finished). */
export function remainingMs(s: EngineState, now: number): number {
  const segment = s.timeline[s.index];
  if (!segment || s.status === 'finished') return 0;
  return segment.durationMs - segmentElapsed(s, now);
}

/** Avanzamento 0..1 del segmento corrente (1 in finished; 0 se durata nulla in idle). */
export function segmentProgress(s: EngineState, now: number): number {
  if (s.status === 'finished') return 1;
  const segment = s.timeline[s.index];
  if (!segment || segment.durationMs === 0) return 0;
  return segmentElapsed(s, now) / segment.durationMs;
}

/** Tempo attivo dell'allenamento: le pause non contano (regola 5). */
export function workoutElapsedMs(s: EngineState, now: number): number {
  if (s.status === 'finished') return s.activeMsBeforeSegment;
  return s.activeMsBeforeSegment + segmentElapsed(s, now);
}

/** Segmento corrente; null se la timeline è vuota o l'allenamento è finito. */
export function currentSegment(s: EngineState): Segment | null {
  if (s.status === 'finished') return null;
  return s.timeline[s.index] ?? null;
}

/** Giro corrente (in finished: roundsTotal dell'ultimo segmento; 0 se timeline vuota). */
export function currentRound(s: EngineState): number {
  if (s.status === 'finished') return s.timeline[s.timeline.length - 1]?.roundsTotal ?? 0;
  return s.timeline[s.index]?.round ?? 0;
}
