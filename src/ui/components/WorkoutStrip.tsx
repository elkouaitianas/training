import { plannedDurationMs, type Segment, type SegmentKind } from '../../domain/compiler';

export interface WorkoutStripProps {
  segments: readonly Segment[];
  /** Durata che riempie la larghezza. Un allenamento più lungo la sostituisce con la sua. */
  scaleMs?: number;
}

/** Stessi colori della schermata di allenamento. */
const TOKEN: Record<SegmentKind, string> = {
  countdown: 'prep',
  exercise: 'work',
  transition: 'prep',
  rest: 'rest',
};

/** L'allenamento come striscia: la lunghezza è la durata, alto = lavoro, basso = pausa. */
export function WorkoutStrip({ segments, scaleMs = 0 }: WorkoutStripProps) {
  const width = Math.max(scaleMs, plannedDurationMs(segments));
  // Inizio di ogni tratto: la somma delle durate precedenti.
  const starts = segments.map((_, i) => plannedDurationMs(segments.slice(0, i)));
  return (
    <svg
      viewBox={`0 0 ${width} 12`}
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{ display: 'block', width: '100%', height: 12 }}
    >
      {segments.map((segment, i) => {
        const work = segment.kind === 'exercise';
        return (
          <rect
            key={i}
            data-kind={segment.kind}
            x={starts[i]}
            y={work ? 0 : 7}
            width={segment.durationMs}
            height={work ? 12 : 5}
            style={{ fill: `var(--${TOKEN[segment.kind]})` }}
          />
        );
      })}
    </svg>
  );
}
