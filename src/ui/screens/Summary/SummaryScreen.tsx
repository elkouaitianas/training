import { useState } from 'react';
import { formatDuration, type WorkoutSummary } from '../Workout/summary';
import '../../theme/level.css';
import './summary.css';

export interface SummaryScreenProps {
  summary: WorkoutSummary;
  onExit: () => void;
  /** Allenamento con il Coach (T-935). */
  coach?: { incomplete: number; counted: boolean; lunges: boolean } | undefined;
}

/** Riepilogo finale (REQ-RUN-15). Solo presentazione. */
export function SummaryScreen({ summary, onExit, coach }: SummaryScreenProps) {
  // Facoltativa, e non cambia lo storico: la risposta resta solo sulla schermata.
  const [answer, setAnswer] = useState<boolean | null>(null);
  const rows = [
    ['Durata', formatDuration(summary.durationMs)],
    ['Esercizi completati', summary.exercisesCompleted],
    ['Giri completati', summary.roundsCompleted],
    ...(coach?.incomplete ? [['Serie incomplete', coach.incomplete] as const] : []),
  ] as const;

  return (
    <main className="summary l-full">
      <h1 className="summary-title">
        {summary.completed ? 'Allenamento completato' : 'Allenamento interrotto'}
      </h1>
      <dl className="summary-list">
        {rows.map(([label, value]) => (
          <div key={label} className="summary-row">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {coach?.counted && (
        <div className="summary-coach" role="group" aria-labelledby="summary-question">
          <h2 id="summary-question">Il conto era giusto?</h2>
          {coach.lunges && <p>Negli affondi possono contare anche i mezzi.</p>}
          <div>
            {(
              [
                [true, 'Sì'],
                [false, 'No'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={answer === value}
                onClick={() => setAnswer(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      <button type="button" className="summary-button" onClick={onExit}>
        Fine
      </button>
    </main>
  );
}
