/** La settimana degli allenamenti (REQ-HIST-02): locale, da lunedì a domenica. Puro. */
export interface WeekEntry {
  /** Partenza, epoch in millisecondi. */
  startedAt: number;
  /** Tempo attivo. */
  durationMs: number;
}

export interface Week {
  /** Allenamenti della settimana, interrotti compresi. */
  count: number;
  /** Somma delle durate. */
  durationMs: number;
  /** Sette giorni, da lunedì a domenica: vero se c'è almeno un allenamento. */
  days: boolean[];
}

/** 0 = lunedì, 6 = domenica. */
export const weekday = (date: Date): number => (date.getDay() + 6) % 7;

/**
 * La settimana che contiene `now`. I confini sono mezzanotti locali calcolate sul calendario:
 * con l'ora legale una settimana dura 167 o 169 ore.
 */
export function weekOf(entries: readonly WeekEntry[], now: number): Week {
  const at = new Date(now);
  const monday = at.getDate() - weekday(at);
  const midnight = (day: number) => new Date(at.getFullYear(), at.getMonth(), day).getTime();
  const from = midnight(monday);
  const to = midnight(monday + 7);
  const week: Week = { count: 0, durationMs: 0, days: Array<boolean>(7).fill(false) };
  for (const { startedAt, durationMs } of entries) {
    if (startedAt < from || startedAt >= to) continue;
    week.count += 1;
    week.durationMs += durationMs;
    week.days[weekday(new Date(startedAt))] = true;
  }
  return week;
}
