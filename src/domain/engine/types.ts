import type { Segment } from '../compiler';

export interface EngineState {
  status: 'idle' | 'running' | 'paused' | 'finished';
  timeline: Segment[];
  /** Segmento corrente. */
  index: number;
  /** Istante (ms) in cui il segmento è (ri)partito. */
  segmentStartAt: number;
  pausedAt: number | null;
  /** Tempo attivo accumulato nei segmenti chiusi. */
  activeMsBeforeSegment: number;
  endedEarly: boolean;
  /** Indici dei segmenti esercizio chiusi con "Salta" (D-061). */
  skipped: readonly number[];
  /** Ultimo secondo del conto alla rovescia emesso nel segmento corrente (null = nessuno). */
  lastCountdownSecond: number | null;
}

export type EngineEvent =
  | { type: 'SEGMENT_STARTED'; index: number; segment: Segment }
  | { type: 'COUNTDOWN_SECOND'; secondsLeft: 3 | 2 | 1 }
  | { type: 'PAUSED' }
  | { type: 'RESUMED' }
  | { type: 'FINISHED'; completed: boolean };

export type Result = { state: EngineState; events: EngineEvent[] };
