import type { Ref } from 'react';
import { monthDays, type DayTotal } from '../../../domain/history';
import { workouts, type HistoryFormat } from './format';

const LETTERS = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

export interface CalendarProps {
  ref: Ref<HTMLElement>;
  /** Il mese mostrato: mezzanotte del primo. */
  month: number;
  today: number;
  totals: Map<number, DayTotal>;
  selected: number | null;
  format: HistoryFormat;
  canBack: boolean;
  canForward: boolean;
  onMonth: (step: number) => void;
  onDay: (day: number) => void;
}

/** "Oggi, 2 allenamenti, 1 interrotto". */
function label(name: string, { count, stopped }: DayTotal): string {
  const text = `${name}, ${workouts(count)}`;
  if (stopped === 0) return text;
  if (stopped < count) return `${text}, ${stopped} ${stopped === 1 ? 'interrotto' : 'interrotti'}`;
  return `${text}, ${count === 1 ? 'interrotto' : 'interrotti'}`;
}

/** Il mese con le frecce (REQ-HIST-02). Solo i giorni con allenamenti si toccano. */
export function Calendar({ ref, ...props }: CalendarProps) {
  const { month, today, totals, selected, format } = props;
  const { blanks, days } = monthDays(month);
  const arrow = (step: -1 | 1, name: string, path: string, active: boolean) => (
    // `aria-disabled` e non `disabled`: all'ultimo mese il fuoco resta sulla freccia.
    <button
      type="button"
      aria-label={name}
      aria-disabled={!active}
      onClick={() => active && props.onMonth(step)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={path} />
      </svg>
    </button>
  );

  return (
    <section ref={ref} className="history-calendar" aria-label="Calendario">
      <div className="history-month">
        {arrow(-1, 'Mese prima', 'M15 5l-7 7 7 7', props.canBack)}
        <h2 aria-live="polite">{format.month(month)}</h2>
        {arrow(1, 'Mese dopo', 'M9 5l7 7-7 7', props.canForward)}
      </div>
      <div className="history-days">
        {LETTERS.map((letter, i) => (
          <span key={i} className="history-letter" aria-hidden="true">
            {letter}
          </span>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <span key={i} />
        ))}
        {days.map((day) => {
          const total = totals.get(day);
          const now = day === today ? ('date' as const) : undefined;
          const number = new Date(day).getDate();
          if (!total) {
            return (
              <span key={day} className="history-day" aria-current={now}>
                {number}
              </span>
            );
          }
          return (
            <button
              key={day}
              type="button"
              className="history-day"
              data-day={day}
              data-mark={total.stopped < total.count ? 'full' : 'ring'}
              aria-current={now}
              aria-pressed={selected === day}
              aria-label={label(format.day(day), total)}
              onClick={() => props.onDay(day)}
            >
              {number}
            </button>
          );
        })}
      </div>
    </section>
  );
}
