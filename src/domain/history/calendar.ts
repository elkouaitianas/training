/** Calendario ed elenco per mesi dello storico (REQ-HIST-02). Date locali. Puro. */
import { weekday } from './week';

export interface DayTotal {
  /** Allenamenti del giorno, interrotti compresi. */
  count: number;
  /** Quanti sono interrotti. */
  stopped: number;
}

export interface MonthGroup<T> {
  /** Mezzanotte locale del primo del mese. */
  month: number;
  entries: T[];
}

const dayOf = (time: number): number => new Date(time).setHours(0, 0, 0, 0);

/** Mezzanotte locale del primo del mese che contiene `time`. */
export function monthOf(time: number): number {
  const date = new Date(dayOf(time));
  return date.setDate(1);
}

/** Il primo del mese che sta `step` mesi dopo `month` (prima, se negativo). */
export function shiftMonth(month: number, step: number): number {
  const date = new Date(month);
  return new Date(date.getFullYear(), date.getMonth() + step, 1).getTime();
}

/** I totali dei giorni con allenamenti; la chiave è la mezzanotte locale. */
export function dayTotals(
  entries: readonly { startedAt: number; completed: boolean }[],
): Map<number, DayTotal> {
  const days = new Map<number, DayTotal>();
  for (const { startedAt, completed } of entries) {
    const key = dayOf(startedAt);
    const total = days.get(key) ?? { count: 0, stopped: 0 };
    total.count += 1;
    if (!completed) total.stopped += 1;
    days.set(key, total);
  }
  return days;
}

/** Le mezzanotti dei giorni del mese, e le caselle vuote prima del primo (lunedì = 0). */
export function monthDays(month: number): { blanks: number; days: number[] } {
  const first = new Date(month);
  const year = first.getFullYear();
  const index = first.getMonth();
  const length = new Date(year, index + 1, 0).getDate();
  return {
    blanks: weekday(first),
    days: Array.from({ length }, (_, i) => new Date(year, index, i + 1).getTime()),
  };
}

/** Divide per mese voci già in ordine di data: l'ordine non cambia. */
export function groupByMonth<T extends { startedAt: number }>(
  entries: readonly T[],
): MonthGroup<T>[] {
  const groups: MonthGroup<T>[] = [];
  for (const entry of entries) {
    const month = monthOf(entry.startedAt);
    const last = groups.at(-1);
    if (last?.month === month) last.entries.push(entry);
    else groups.push({ month, entries: [entry] });
  }
  return groups;
}
