export type SegmentKind = 'countdown' | 'exercise' | 'transition' | 'rest';

export interface Segment {
  kind: SegmentKind;
  /** Per esercizi a ripetizioni: reps × round(secondsPerRep × 1000). */
  durationMs: number;
  /** Esercizio corrente (exercise) o successivo (countdown, transition, rest). */
  exerciseId?: string;
  target?: { reps: number } | { seconds: number };
  round: number;
  roundsTotal: number;
  blockIndex: number;
  stepIndex: number;
}
