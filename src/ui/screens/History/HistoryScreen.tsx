import { useEffect, useState } from 'react';
import { compile, plannedDurationMs, type Segment } from '../../../domain/compiler';
import type { Catalog, Workout } from '../../../domain/model';
import type { HistoryEntry, HistoryRepo } from '../../../storage';
import { WorkoutStrip } from '../../components';
import { BackButton } from '../Home';
import { formatDuration } from '../Workout/summary';
import './history.css';

export interface HistoryScreenProps {
  history: HistoryRepo;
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

/** I tratti fatti nei primi `ms`: l'ultimo è tagliato. */
function firstMs(segments: readonly Segment[], ms: number): Segment[] {
  const done: Segment[] = [];
  let left = ms;
  for (const segment of segments) {
    if (left <= 0) break;
    done.push({ ...segment, durationMs: Math.min(segment.durationMs, left) });
    left -= segment.durationMs;
  }
  return done;
}

/**
 * La striscia si ferma dove ci si è fermati. Usa il workout del catalogo: la voce non salva
 * i parametri cambiati prima della partenza.
 */
function EntryStrip({ entry, segments }: { entry: HistoryEntry; segments: readonly Segment[] }) {
  const scaleMs = plannedDurationMs(segments);
  return (
    <span className="history-strip">
      <span className="history-todo">
        <WorkoutStrip segments={segments} />
      </span>
      <span className="history-done">
        <WorkoutStrip
          segments={entry.completed ? segments : firstMs(segments, entry.durationMs)}
          scaleMs={scaleMs}
        />
      </span>
    </span>
  );
}

/** Storico degli allenamenti (REQ-HIST-01, D-062). `list` li dà dal più recente. */
export function HistoryScreen({ history, workouts, catalog, onBack }: HistoryScreenProps) {
  const [entries, setEntries] = useState<HistoryEntry[] | 'error' | null>(null);
  useEffect(() => {
    history.list().then(setEntries, () => setEntries('error'));
  }, [history]);

  return (
    <main className="home history">
      <div className="ask-bar">
        <BackButton onClick={onBack} />
        <h1 className="ask-title">Storico</h1>
      </div>
      {entries === 'error' && <p className="empty">Lo storico non si può leggere. Riapri l'app.</p>}
      {Array.isArray(entries) && entries.length === 0 && (
        <p className="empty">Nessun allenamento nello storico. Fanne uno: lo trovi qui.</p>
      )}
      {Array.isArray(entries) && entries.length > 0 && (
        <ul className="list history-list">
          {entries.map((entry) => {
            const workout = workouts.find(({ id }) => id === entry.workoutId);
            return (
              <li key={entry.id} className="history-entry">
                <div className="card-head">
                  <h2 className="card-name">{entry.workoutName || 'Allenamento'}</h2>
                  <b className="history-time">
                    {formatDuration(Math.round(entry.durationMs / 1000) * 1000)}
                  </b>
                </div>
                {workout && <EntryStrip entry={entry} segments={compile(workout, catalog)} />}
                <div className="history-meta">
                  <span className="muted">{formatDate(entry.startedAt)}</span>
                  <span>{entry.completed ? 'Completato' : 'Interrotto'}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
