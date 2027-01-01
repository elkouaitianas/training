import { describe, expect, it } from 'vitest';
import { dayTotals, groupByMonth, monthDays, monthOf, shiftMonth } from './calendar';

const at = (year: number, month: number, day: number, hours = 0, minutes = 0) =>
  new Date(year, month - 1, day, hours, minutes).getTime();
const entry = (startedAt: number, completed = true) => ({ startedAt, completed });

describe('calendario dello storico', () => {
  it('REQ-HIST-02: il mese comincia alla mezzanotte locale del primo', () => {
    for (const time of [at(2026, 12, 1), at(2026, 12, 17, 12, 30), at(2026, 12, 31, 23, 59)]) {
      expect(monthOf(time)).toBe(at(2026, 12, 1));
    }
    // L'ora legale del 29 marzo non sposta il confine.
    expect(monthOf(at(2026, 3, 31, 23, 59))).toBe(at(2026, 3, 1));
  });

  it('REQ-HIST-02: le frecce passano di anno', () => {
    expect(shiftMonth(at(2026, 12, 1), 1)).toBe(at(2027, 1, 1));
    expect(shiftMonth(at(2027, 1, 1), -1)).toBe(at(2026, 12, 1));
  });

  it('REQ-HIST-02: i totali sono per giorno locale, con gli interrotti a parte', () => {
    const totals = dayTotals([
      entry(at(2026, 12, 22, 23, 59)),
      entry(at(2026, 12, 22, 0, 0), false),
      entry(at(2026, 12, 23, 0, 0), false),
    ]);
    expect([...totals]).toEqual([
      [at(2026, 12, 22), { count: 2, stopped: 1 }],
      [at(2026, 12, 23), { count: 1, stopped: 1 }],
    ]);
  });

  it.each([
    // mese, caselle vuote prima del primo, giorni
    [2026, 12, 1, 31],
    [2026, 6, 0, 30],
    [2026, 11, 6, 30],
    [2028, 2, 1, 29],
  ])('REQ-HIST-02: %i-%i ha %i caselle vuote e %i giorni', (year, month, blanks, length) => {
    const grid = monthDays(at(year, month, 1));
    expect(grid.blanks).toBe(blanks);
    expect(grid.days).toHaveLength(length);
    expect(grid.days[0]).toBe(at(year, month, 1));
    expect(grid.days.at(-1)).toBe(at(year, month, length));
  });

  it('REQ-HIST-02: i gruppi per mese tengono l’ordine e distinguono gli anni', () => {
    const entries = [
      entry(at(2026, 12, 2)),
      entry(at(2026, 12, 1)),
      entry(at(2026, 11, 30, 23, 59)),
      entry(at(2025, 11, 3)),
    ];
    expect(groupByMonth(entries)).toEqual([
      { month: at(2026, 12, 1), entries: entries.slice(0, 2) },
      { month: at(2026, 11, 1), entries: [entries[2]] },
      { month: at(2025, 11, 1), entries: [entries[3]] },
    ]);
    expect(groupByMonth([])).toEqual([]);
  });
});
