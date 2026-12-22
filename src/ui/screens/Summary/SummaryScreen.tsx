import { formatDuration, type WorkoutSummary } from '../Workout/summary';
import '../../theme/level.css';
import './summary.css';

export interface SummaryScreenProps {
  summary: WorkoutSummary;
  onExit: () => void;
}

/** Riepilogo finale (REQ-RUN-15). Solo presentazione. */
export function SummaryScreen({ summary, onExit }: SummaryScreenProps) {
  const rows = [
    ['Durata', formatDuration(summary.durationMs)],
    ['Esercizi completati', summary.exercisesCompleted],
    ['Giri completati', summary.roundsCompleted],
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
      <button type="button" className="summary-button" onClick={onExit}>
        Fine
      </button>
    </main>
  );
}
