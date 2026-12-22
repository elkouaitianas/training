import { useEffect, useState } from 'react';
import type { Catalog, Workout } from '../../../domain/model';
import type { HistoryEntry, HistoryRepo } from '../../../storage';
import { TopBar } from '../../components';
import { formatDuration } from '../Workout/summary';
import './history.css';

export interface HistoryScreenProps {
  history: HistoryRepo;
  /** Passati dall'app, ma non più letti: la voce mostra solo ciò che ha salvato. */
  workouts: readonly Workout[];
  catalog: Catalog;
  onBack: () => void;
}

/** "Oggi, 07:40" o "Sabato 19, 18:05". Mese e anno solo se diversi da quelli di oggi. */
function formatDate(startedAt: number, now = new Date()): string {
  const date = new Date(startedAt);
  const sameYear = date.getFullYear() === now.getFullYear();
  const sameMonth = sameYear && date.getMonth() === now.getMonth();
  const day =
    sameMonth && date.getDate() === now.getDate()
      ? 'oggi'
      : date.toLocaleDateString('it-IT', {
          weekday: 'long',
          day: 'numeric',
          month: sameMonth ? undefined : 'long',
          year: sameYear ? undefined : 'numeric',
        });
  const time = date.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${time}`;
}

/** Storico degli allenamenti (REQ-HIST-01, D-062). `list` li dà dal più recente. */
export function HistoryScreen({ history, onBack }: HistoryScreenProps) {
  const [entries, setEntries] = useState<HistoryEntry[] | 'error' | null>(null);
  useEffect(() => {
    history.list().then(setEntries, () => setEntries('error'));
  }, [history]);

  return (
    <main className="l-page l-empty">
      <TopBar title="Storico" onBack={onBack} />
      {entries === 'error' && (
        <p className="history-empty">Lo storico non si può leggere. Riapri l'app.</p>
      )}
      {Array.isArray(entries) && entries.length === 0 && (
        <p className="history-empty">Nessun allenamento nello storico. Fanne uno: lo trovi qui.</p>
      )}
      {Array.isArray(entries) && entries.length > 0 && (
        <ul className="history-list">
          {entries.map((entry) => (
            <li key={entry.id}>
              <div className="history-what">
                <h2>{entry.workoutName || 'Allenamento'}</h2>
                <p>{formatDate(entry.startedAt)}</p>
                {!entry.completed && <p className="history-stopped">Interrotto</p>}
              </div>
              <b className="history-time">
                {formatDuration(Math.round(entry.durationMs / 1000) * 1000)}
              </b>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
