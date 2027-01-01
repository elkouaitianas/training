import type { Segment } from '../../../domain/compiler';
import type { RunnerSnapshot } from '../../../runner';

export interface WorkoutSummary {
  durationMs: number;
  exercisesCompleted: number;
  roundsCompleted: number;
  completed: boolean;
}

/**
 * Riepilogo di un allenamento (REQ-RUN-15). Un esercizio è completato quando il motore lo ha
 * superato senza "Salta" (D-061). Con "Termina" l'esercizio corrente non conta. Un giro è
 * completato quando è superato il suo ultimo esercizio. Non usa `currentRound`: a fine
 * allenamento quel valore è il totale dei giri anche dopo "Termina".
 */
export function summarize(timeline: Segment[], snapshot: RunnerSnapshot): WorkoutSummary {
  const { status, index, endedEarly, skipped } = snapshot.state;
  const completed = status === 'finished' && !endedEarly;
  const passed = completed ? timeline.length : index;
  const lastOfRound = new Map<string, number>();
  let exercisesCompleted = 0;
  timeline.forEach((segment, i) => {
    if (segment.kind !== 'exercise') return;
    lastOfRound.set(`${segment.blockIndex}:${segment.round}`, i);
    if (i < passed && !skipped.includes(i)) exercisesCompleted += 1;
  });
  return {
    durationMs: snapshot.workoutElapsedMs,
    exercisesCompleted,
    roundsCompleted: [...lastOfRound.values()].filter((i) => i < passed).length,
    completed,
  };
}

export const pad = (n: number): string => String(n).padStart(2, '0');

/**
 * 272900 ms -> "04:32". Solo secondi già compiuti, dopo l'arrotondamento al millisecondo:
 * 309999,9999 ms dà "05:10". La usano riepilogo e storico (REQ-RUN-15).
 */
export function formatDuration(ms: number, minuteDigits = 2): string {
  const s = Math.floor(Math.round(ms) / 1000);
  return `${String(Math.floor(s / 60)).padStart(minuteDigits, '0')}:${pad(s % 60)}`;
}
