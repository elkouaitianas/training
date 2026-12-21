import { useId } from 'react';
import { breathAt } from './breath';
import { ChalkFilter } from './Figure';

interface BreathCircleProps {
  elapsedMs: number;
  /** true: il cerchio non cambia dimensione. La parola resta. */
  reducedMotion?: boolean;
}

/** Dimensione fissa con "riduci animazioni": a metà tra vuoto e pieno. */
const STILL_SCALE = 0.5;

/** Cerchio del respiro guidato durante il riposo (REQ-RUN-07). Il componente non ha timer. */
export function BreathCircle({ elapsedMs, reducedMotion = false }: BreathCircleProps) {
  const filterId = useId();
  const { word, scale } = breathAt(elapsedMs);
  const radius = (18 + 22 * (reducedMotion ? STILL_SCALE : scale)) * 0.9;

  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%">
      <ChalkFilter id={filterId} />
      <circle cx={50} cy={46} r={40} fill="none" stroke="var(--band)" strokeWidth={2.5} />
      <circle
        className="breath-disc"
        cx={50}
        cy={46}
        r={radius.toFixed(2)}
        fill="var(--rest)"
        opacity={0.85}
        filter={`url(#${filterId})`}
      />
      <text
        x={50}
        y={98}
        textAnchor="middle"
        fontSize={10}
        fontWeight={700}
        fill="var(--ink)"
        opacity={0.8}
      >
        {word}
      </text>
    </svg>
  );
}
