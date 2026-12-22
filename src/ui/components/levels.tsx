import type { ButtonHTMLAttributes } from 'react';
import { LEVELS } from '../../domain/model';
import type { Level } from '../../domain/model';
import '../screens/Home/chips.css';
import './sheet.css';

export const LEVEL_NAMES: Record<Level, string> = {
  principiante: 'Principiante',
  intermedio: 'Intermedio',
  avanzato: 'Avanzato',
};

/** Tre barre: piene fino al livello. */
function Bars({ level }: { level: Level }) {
  return (
    <svg className="level-bars" viewBox="0 0 18 16" aria-hidden="true">
      {LEVELS.map((key, i) => (
        <rect
          key={key}
          x={i * 7}
          y={10 - i * 5}
          width="4"
          height={6 + i * 5}
          rx="1"
          opacity={i <= LEVELS.indexOf(level) ? 1 : 0.35}
        />
      ))}
    </svg>
  );
}

/** Il pulsante del livello: apre il pannello. */
export function LevelButton({
  level,
  className,
  ...button
}: ButtonHTMLAttributes<HTMLButtonElement> & { level: Level }) {
  return (
    <button
      type="button"
      {...button}
      className={className ? `level-button ${className}` : 'level-button'}
      aria-haspopup="dialog"
      aria-label={`Livello: ${LEVEL_NAMES[level]}`}
    >
      <Bars level={level} />
      {LEVEL_NAMES[level]}
      <svg className="level-chevron" viewBox="0 0 12 8" aria-hidden="true">
        <path d="M1 1.5l5 5 5-5" />
      </svg>
    </button>
  );
}

/** Il contenuto del pannello "Livello generale" (REQ-LEV-01). */
export function LevelOptions({
  value,
  onSelect,
}: {
  value: Level;
  onSelect: (level: Level) => void;
}) {
  return (
    <>
      <p>Si applica a tutti gli allenamenti. Le varianti che scegli tu hanno la precedenza.</p>
      <div className="level-options">
        {LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            className="level-chip"
            aria-pressed={level === value}
            data-close
            onClick={() => onSelect(level)}
          >
            <Bars level={level} />
            {LEVEL_NAMES[level]}
            {level === value && <span aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>
    </>
  );
}
