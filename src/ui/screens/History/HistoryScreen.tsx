import { useEffect, useMemo, useRef, useState } from 'react';
import { dayTotals, groupByMonth, monthOf, shiftMonth, weekOf } from '../../../domain/history';
import type { HistoryEntry, HistoryRepo } from '../../../storage';
import { TopBar } from '../../components';
import { formatDuration } from '../Workout/summary';
import { Calendar } from './Calendar';
import { historyFormat, workouts, type HistoryFormat } from './format';
import './history.css';

export interface HistoryScreenProps {
  history: HistoryRepo;
  onBack: () => void;
}

/** Storico degli allenamenti (REQ-HIST-01, REQ-HIST-02). `list` li dà dal più recente. */
export function HistoryScreen({ history, onBack }: HistoryScreenProps) {
  const [entries, setEntries] = useState<HistoryEntry[] | 'error' | null>(null);
  useEffect(() => {
    history.list().then(setEntries, () => setEntries('error'));
  }, [history]);

  return (
    <main className="history l-page l-empty">
      <TopBar title="Storico" onBack={onBack} />
      {entries === 'error' && (
        <p className="history-empty">Lo storico non si può leggere. Riapri l'app.</p>
      )}
      {Array.isArray(entries) && entries.length === 0 && (
        <p className="history-empty">Nessun allenamento nello storico. Fanne uno: lo trovi qui.</p>
      )}
      {Array.isArray(entries) && entries.length > 0 && <Filled entries={entries} />}
    </main>
  );
}

/** Settimana, calendario ed elenco. C'è almeno una voce. */
function Filled({ entries }: { entries: HistoryEntry[] }) {
  const [now] = useState(() => Date.now());
  const today = new Date(now).setHours(0, 0, 0, 0);
  const current = monthOf(now);
  const [month, setMonth] = useState(current);
  const [selected, setSelected] = useState<number | null>(null);
  const calendar = useRef<HTMLElement>(null);
  const list = useRef<HTMLElement>(null);

  const format = useMemo(() => historyFormat(now), [now]);
  const totals = useMemo(() => dayTotals(entries), [entries]);
  const oldest = useMemo(() => monthOf(Math.min(...totals.keys())), [totals]);

  // Il mese corrente tiene anche le voci con data futura (orologio cambiato).
  const groups = useMemo(() => {
    const end = shiftMonth(month, 1);
    return groupByMonth(
      entries.filter(({ startedAt }) =>
        selected === null
          ? month === current || startedAt < end
          : new Date(startedAt).setHours(0, 0, 0, 0) === selected,
      ),
    );
  }, [entries, month, current, selected]);

  // Il giorno toccato può stare in fondo allo schermo: la prima voce si deve vedere.
  useEffect(() => {
    if (selected === null) return;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    list.current
      ?.querySelector('li')
      ?.scrollIntoView?.({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [selected]);

  function showAll() {
    // "Mostra tutti" sparisce: il fuoco torna al giorno che era scelto.
    calendar.current?.querySelector<HTMLElement>(`[data-day="${selected}"]`)?.focus();
    setSelected(null);
  }

  return (
    <>
      <ThisWeek entries={entries} now={now} />
      <Calendar
        ref={calendar}
        month={month}
        today={today}
        totals={totals}
        selected={selected}
        format={format}
        canBack={month > oldest}
        canForward={month < current}
        onMonth={(step) => {
          setMonth(shiftMonth(month, step));
          setSelected(null);
        }}
        onDay={(day) => setSelected(day === selected ? null : day)}
      />
      <section ref={list} aria-label="Elenco degli allenamenti">
        {groups.map((group) => (
          <div key={group.month}>
            <div className="history-head">
              <h2>{selected === null ? format.month(group.month) : format.day(selected)}</h2>
              {selected === null ? (
                <span>{workouts(group.entries.length)}</span>
              ) : (
                <button type="button" onClick={showAll}>
                  Mostra tutti
                </button>
              )}
            </div>
            <Rows entries={group.entries} format={format} />
          </div>
        ))}
      </section>
    </>
  );
}

/** Il riquadro "Questa settimana": da lunedì, interrotti compresi. */
function ThisWeek({ entries, now }: { entries: HistoryEntry[]; now: number }) {
  const week = weekOf(entries, now);
  const minutes = Math.floor(Math.round(week.durationMs) / 60_000);
  const last = weekOf(entries, new Date(now).setDate(new Date(now).getDate() - 7)).count;
  return (
    <section className="history-week l-full">
      <h2>Questa settimana</h2>
      {week.count > 0 ? (
        <p className="history-numbers">
          <span>
            <b>{week.count}</b> {week.count === 1 ? 'allenamento' : 'allenamenti'}
          </span>
          <span>
            <b>{minutes}</b> {minutes === 1 ? 'minuto' : 'minuti'}
          </span>
        </p>
      ) : (
        <div className="history-quiet">
          <p>Ancora nessun allenamento.</p>
          {last > 0 && <p>Settimana scorsa: {last}.</p>}
        </div>
      )}
    </section>
  );
}

function Rows({ entries, format }: { entries: HistoryEntry[]; format: HistoryFormat }) {
  return (
    <ul className="history-list">
      {entries.map((entry) => (
        <li key={entry.id}>
          <div className="history-what">
            <h3>{entry.workoutName || 'Allenamento'}</h3>
            <p>{format.date(entry.startedAt)}</p>
            {!entry.completed && <p className="history-stopped">Interrotto</p>}
          </div>
          <b className="history-time">{formatDuration(entry.durationMs)}</b>
        </li>
      ))}
    </ul>
  );
}
