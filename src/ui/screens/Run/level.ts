import type { RunnerSnapshot } from '../../../runner';

/**
 * Frazione piena del colore (REQ-RUN-18, D-069), da 0 a 1. Nell'esercizio è il tempo che resta.
 * Nelle altre fasi è il tempo passato: un riposo e la transizione che lo segue fanno un solo
 * riempimento. Senza segmento vale 0.
 */
export function levelValue({ state, segment, segmentProgress }: RunnerSnapshot): number {
  if (!segment) return 0;
  if (segment.kind === 'exercise') return 1 - segmentProgress;
  // `compile` mette il riposo solo subito prima di una transizione. Quindi un riposo prima
  // del segmento vuol dire "transizione dopo il riposo", e una transizione dopo vuol dire "riposo".
  const previous = state.timeline[state.index - 1];
  const next = state.timeline[state.index + 1];
  const before = previous?.kind === 'rest' ? previous.durationMs : 0;
  const after = next?.kind === 'transition' ? next.durationMs : 0;
  return (before + segmentProgress * segment.durationMs) / (before + segment.durationMs + after);
}
