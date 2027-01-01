/**
 * Testi dello storico. I formattatori si creano una volta sola per apertura:
 * `toLocaleDateString` ne crea uno a ogni chiamata e con 1000 voci si sente.
 */
const cap = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

export const workouts = (count: number): string =>
  `${count} ${count === 1 ? 'allenamento' : 'allenamenti'}`;

export function historyFormat(now: number) {
  const today = new Date(now);
  const cache = new Map<string, Intl.DateTimeFormat>();
  const format = (date: Date, options: Intl.DateTimeFormatOptions) => {
    const key = JSON.stringify(options);
    let formatter = cache.get(key);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat('it-IT', options);
      cache.set(key, formatter);
    }
    return cap(formatter.format(date));
  };

  /** "Oggi" o "Sabato 19". Mese e anno solo se diversi da quelli di oggi. */
  const day = (time: number): string => {
    const date = new Date(time);
    const sameYear = date.getFullYear() === today.getFullYear();
    const sameMonth = sameYear && date.getMonth() === today.getMonth();
    if (sameMonth && date.getDate() === today.getDate()) return 'Oggi';
    return format(date, {
      weekday: 'long',
      day: 'numeric',
      month: sameMonth ? undefined : 'long',
      year: sameYear ? undefined : 'numeric',
    });
  };

  return {
    day,
    /** "Oggi, 07:40" o "Sabato 19, 18:05". */
    date: (time: number): string =>
      `${day(time)}, ${format(new Date(time), { hour: '2-digit', minute: '2-digit' })}`,
    /** "Dicembre"; con l'anno se non è quello di oggi. */
    month: (time: number): string => {
      const date = new Date(time);
      const sameYear = date.getFullYear() === today.getFullYear();
      return format(date, { month: 'long', year: sameYear ? undefined : 'numeric' });
    },
  };
}

export type HistoryFormat = ReturnType<typeof historyFormat>;
