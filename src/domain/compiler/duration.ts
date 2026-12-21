import type { Segment } from './types';

/** Durata prevista: somma delle durate dei segmenti (REQ-WK-05). */
export function plannedDurationMs(timeline: readonly Segment[]): number {
  let total = 0;
  for (const segment of timeline) total += segment.durationMs;
  return total;
}
