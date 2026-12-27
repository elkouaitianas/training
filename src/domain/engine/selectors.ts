import type { Segment } from '../compiler';
import { segmentElapsed } from './engine';
import { MAX_FALLBACKS, type CoachState, type EngineState } from './types';

/** Fase del Coach nel segmento corrente; null se il segmento va a tempo. */
export function coachPhase(s: EngineState): CoachState['phase'] {
  return s.status === 'finished' ? null : (s.coach?.phase ?? null);
}

/** Il Coach si è spento dopo troppi passaggi a tempo. */
export function coachSpent(s: EngineState): boolean {
  return (s.coach?.fallbacks.length ?? 0) >= MAX_FALLBACKS;
}

/** Ripetizioni che restano in attesa o in serie aperta; altrimenti null. */
export function repsLeft(s: EngineState): number | null {
  if (!coachPhase(s)) return null;
  return (s.timeline[s.index]!.target as { reps: number }).reps - s.coach!.reps;
}

/**
 * Millisecondi residui nel segmento corrente (0 in finished). Con il Coach seguono le ripetizioni
 * che restano, non il tempo: numero e colore continuano a funzionare.
 */
export function remainingMs(s: EngineState, now: number): number {
  const segment = s.timeline[s.index];
  if (!segment || s.status === 'finished') return 0;
  const left = repsLeft(s);
  if (left === null) return segment.durationMs - segmentElapsed(s, now);
  return left * (segment.durationMs / (segment.target as { reps: number }).reps);
}

/** Avanzamento 0..1 del segmento corrente (1 in finished; 0 se durata nulla in idle). */
export function segmentProgress(s: EngineState, now: number): number {
  if (s.status === 'finished') return 1;
  const segment = s.timeline[s.index];
  if (!segment || segment.durationMs === 0) return 0;
  const left = repsLeft(s);
  if (left !== null) return 1 - left / (segment.target as { reps: number }).reps;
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
