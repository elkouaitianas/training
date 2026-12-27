import type { Segment } from '../compiler';

/** Passaggi a tempo dopo i quali il Coach si spegne. */
export const MAX_FALLBACKS = 2;

/** Serie contate dal Coach (T-931). I tempi sono relativi al segmento: la pausa li ferma. */
export interface CoachState {
  /** Id degli esercizi contati. Vale solo per i passi a ripetizioni. */
  counted: readonly string[];
  /** Segmento corrente: in attesa di "pronto", serie aperta, o null se va a tempo. */
  phase: 'waiting' | 'set' | null;
  /** Ripetizioni contate nella serie aperta. */
  reps: number;
  /** Tempo nel segmento all'ultima ripetizione (o a "pronto"). */
  lastRepMs: number;
  /** La fotocamera ha perso la persona: "ferma" non vale. */
  lost: boolean;
  /** Indici delle serie contate di fila passate a tempo. Con 2 il Coach è spento. */
  fallbacks: readonly number[];
  /** Indici delle serie chiuse perché senza ripetizioni. */
  incomplete: readonly number[];
}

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
  /** Presente solo se l'allenamento ha esercizi contati. */
  coach?: CoachState;
}

export type EngineEvent =
  | { type: 'SEGMENT_STARTED'; index: number; segment: Segment }
  | { type: 'COUNTDOWN_SECOND'; secondsLeft: 3 | 2 | 1 }
  /** La serie passa a tempo. Quando è la seconda di fila arriva solo COACH_OFF. */
  | { type: 'COACH_TIMED' }
  | { type: 'COACH_OFF' }
  | { type: 'PAUSED' }
  | { type: 'RESUMED' }
  | { type: 'FINISHED'; completed: boolean };

export type Result = { state: EngineState; events: EngineEvent[] };
