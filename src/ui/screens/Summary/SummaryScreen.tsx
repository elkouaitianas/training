import { useState } from 'react';
import type { Week } from '../../../domain/history';
import { formatDuration, type WorkoutSummary } from '../Workout/summary';
import { CheerFigure } from './CheerFigure';
import { countsText, ordinalText, WEEKDAYS } from './text';
import '../../theme/level.css';
import './summary.css';

export interface SummaryScreenProps {
  /** Nome dell'allenamento. */
  name: string;
  summary: WorkoutSummary;
  /** La settimana, questo allenamento compreso. Assente finché non è letta, o se non c'è. */
  week?: Week | null | undefined;
  onExit: () => void;
  /** Allenamento con il Coach (T-935). */
  coach?: { incomplete: number; counted: boolean; lunges: boolean } | undefined;
}

/** Riepilogo finale (REQ-RUN-15). Solo presentazione. */
export function SummaryScreen({ name, summary, week, onExit, coach }: SummaryScreenProps) {
  // Facoltativa, e non cambia lo storico: la risposta resta solo sulla schermata.
  const [answer, setAnswer] = useState<boolean | null>(null);

  return (
    <main className="summary l-full">
      <div className="summary-scroll">
        <div className="summary-content">
          <h1 className="summary-title">{name}</h1>
          <p className="summary-state">{summary.completed ? 'Completato' : 'Interrotto'}</p>
          <CheerFigure cheer={summary.completed} />
          <p className="summary-time">
            <span className="sr-only">Durata </span>
            {formatDuration(summary.durationMs)}
          </p>
          <p className="summary-counts">
            {countsText(summary.roundsCompleted, summary.exercisesCompleted)}
          </p>
          {!!coach?.incomplete && (
            <p className="summary-incomplete">Serie incomplete: {coach.incomplete}</p>
          )}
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
          {/* Il posto c'è sempre: quando la settimana arriva non si sposta nulla. */}
          <div className="summary-week" data-empty={week ? undefined : true}>
            <p className="summary-ordinal">{week ? ordinalText(week.count) : '\u00a0'}</p>
            <ul className="summary-days">
              {WEEKDAYS.map((day, i) => (
                <li key={day} data-done={week?.days[i] || undefined}>
                  <span aria-hidden>{day.charAt(0)}</span>
                  <span className="sr-only">
                    {day}, {week?.days[i] ? 'fatto' : 'non fatto'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <button type="button" className="summary-button" onClick={onExit}>
        Fine
      </button>
    </main>
  );
}
