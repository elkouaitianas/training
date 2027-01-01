import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { weekOf } from './week';

let zone: string | undefined;
beforeEach(() => {
  zone = process.env['TZ'];
  process.env['TZ'] = 'Europe/Rome';
});
afterEach(() => {
  if (zone === undefined) delete process.env['TZ'];
  else process.env['TZ'] = zone;
});

/** Ora locale. */
const at = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min).getTime();
const entry = (startedAt: number, durationMs = 1000) => ({ startedAt, durationMs });
const flags = (days: boolean[]) => days.map((done) => (done ? 'x' : '.')).join('');

describe('weekOf (REQ-HIST-02)', () => {
  it('REQ-HIST-02: storico vuoto, sette giorni non fatti', () => {
    expect(weekOf([], at(2026, 3, 4))).toEqual({
      count: 0,
      durationMs: 0,
      days: [false, false, false, false, false, false, false],
    });
  });

  it('REQ-HIST-02: da lunedì 00:00 a domenica 23:59; somma numero e durata', () => {
    const entries = [
      entry(at(2026, 3, 1, 23, 59), 1), // domenica prima
      entry(at(2026, 3, 2, 0, 0), 10), // lunedì
      entry(at(2026, 3, 4, 7), 100),
      entry(at(2026, 3, 4, 19), 1000), // due nello stesso giorno
      entry(at(2026, 3, 8, 23, 59), 10_000), // domenica
      entry(at(2026, 3, 9, 0, 0), 100_000), // lunedì dopo
    ];
    // Lo stesso risultato da qualunque momento della settimana.
    for (const now of [at(2026, 3, 2, 0, 0), at(2026, 3, 5), at(2026, 3, 8, 23, 59)]) {
      const week = weekOf(entries, now);
      expect(week.count).toBe(4);
      expect(week.durationMs).toBe(11_110);
      expect(flags(week.days)).toBe('x.x...x');
    }
  });

  it('REQ-HIST-02: la settimana a cavallo dell’anno è una sola', () => {
    const entries = [
      entry(at(2026, 12, 27)), // domenica: settimana prima
      entry(at(2026, 12, 28)), // lunedì
      entry(at(2026, 12, 31, 23, 59)),
      entry(at(2027, 1, 1, 0, 0)),
      entry(at(2027, 1, 3)),
      entry(at(2027, 1, 4, 0, 0)),
    ];
    const week = weekOf(entries, at(2027, 1, 1));
    expect(week.count).toBe(4);
    expect(flags(week.days)).toBe('x..xx.x');
    expect(weekOf(entries, at(2026, 12, 29))).toEqual(week);
  });

  it.each([
    // Domenica 29/3/2026: l'ora va avanti, la settimana dura 167 ore.
    ['inizio', at.bind(null, 2026, 3, 23, 0, 0), at.bind(null, 2026, 3, 30, 0, 0), 167],
    // Domenica 25/10/2026: l'ora torna indietro, 169 ore.
    ['fine', at.bind(null, 2026, 10, 19, 0, 0), at.bind(null, 2026, 10, 26, 0, 0), 169],
  ])('REQ-HIST-02: %s dell’ora legale, i confini restano a mezzanotte', (_, from, to, hours) => {
    // `at` legato legge il fuso al momento della prova.
    const start = from();
    const end = to();
    expect((end - start) / 3_600_000).toBe(hours);
    const week = weekOf(
      [entry(start - 60_000), entry(start), entry(end - 60_000), entry(end)],
      start + 3 * 86_400_000,
    );
    expect(week.count).toBe(2);
    expect(flags(week.days)).toBe('x.....x');
  });
});
