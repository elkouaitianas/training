import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearSeries,
  loadSeries,
  loadThresholds,
  saveSeries,
  saveThresholds,
  toText,
  totals,
  type Series,
} from './results';

const series = (counted: number, real: number, more: Partial<Series> = {}): Series => ({
  at: '2026-12-23T10:30:00.000Z',
  exercise: 'squat',
  view: 'lato',
  model: 'full',
  delegate: 'CPU',
  source: 'camera',
  counted,
  real,
  restarts: 1,
  visiblePct: 96,
  fps: 21.5,
  fpsWorst: 19,
  durationS: 40,
  ...more,
});
const outcome = (list: Series[]) => totals(list).map((t) => t.outcome);
const tens = (...counted: number[]) => counted.map((c) => series(c, 10));

describe('attesa del via (T-929)', () => {
  beforeEach(() => localStorage.clear());

  it('LAB-183: i secondi di attesa si salvano e si copiano; senza, non si scrivono', () => {
    saveSeries(localStorage, series(10, 10, { waited: 12 }));
    expect(toText(loadSeries(localStorage))).toContain('Durata 40 s. Via dopo 12 s.');
    expect(toText([series(10, 10)])).not.toContain('Via dopo');
  });
});

describe('risultati', () => {
  beforeEach(() => localStorage.clear());

  it('LAB-24: ogni serie entro ±1 e al massimo 2 errori su 50', () => {
    expect(outcome(tens(10, 9, 11, 10, 10))).toEqual(['soglia superata']);
    expect(outcome(tens(9, 9, 11, 10, 10))).toEqual(['soglia non superata']);
    expect(outcome(tens(12))).toEqual(['soglia non superata']);
    expect(outcome(tens(10, 8, 10, 10, 10))).toEqual(['soglia non superata']);
    expect(outcome(tens(9, 9))).toEqual(['da completare (20 di 50)']);
    // Tre errori su 20 possono rientrare solo con 75 ripetizioni: per ora non passa.
    expect(outcome(tens(9, 9, 9))).toEqual(['soglia non superata']);
    expect(outcome(tens(9, 9, 9, 10, 10, 10, 10, 10))).toEqual(['soglia superata']);
  });

  it('LAB-41: i 50 bastano; errori in proporzione', () => {
    expect(outcome([series(49, 49)])).toEqual(['da completare (49 di 50)']);
    expect(outcome([series(50, 50)])).toEqual(['soglia superata']);
    const many = (errors: number) =>
      outcome([...tens(10, 10, 10, 10), ...Array.from({ length: errors }, () => series(9, 10))])[0];
    // 4 errori su 80 passano il limite di 2 su 50; 3 su 70 anche.
    expect([many(2), many(3), many(4)]).toEqual([
      'soglia superata',
      'soglia non superata',
      'soglia non superata',
    ]);
    const exact = [...Array.from({ length: 3 }, () => series(24, 25))];
    expect(outcome(exact)).toEqual(['soglia superata']);
    expect(outcome([series(23, 24), series(24, 25), series(24, 25)])).toEqual([
      'soglia non superata',
    ]);
  });

  it('LAB-25: plank, ogni tenuta entro ±2 s', () => {
    const plank = (counted: number) => series(counted, 30, { exercise: 'plank' });
    expect(outcome([plank(28), plank(32)])).toEqual(['soglia superata']);
    expect(outcome([plank(27)])).toEqual(['soglia non superata']);
  });

  it('LAB-26: totali separati per esercizio e vista', () => {
    const list = [
      series(10, 10),
      series(8, 10, { view: 'diagonale' }),
      series(5, 5, { exercise: 'ponte' }),
    ];
    expect(totals(list).map((t) => [t.label, t.series, t.real, t.errors])).toEqual([
      ['Squat, di lato', 1, 10, 0],
      ['Squat, in diagonale', 1, 10, 2],
      ['Ponte glutei, di lato', 1, 5, 0],
    ]);
  });

  it('LAB-51: le serie da video restano nell’elenco ma non nel totale', () => {
    const list = [series(10, 10), series(5, 10, { source: 'video' })];
    expect(totals(list).map((t) => [t.series, t.errors])).toEqual([[1, 0]]);
    expect(totals([series(5, 10, { source: 'video' })])).toEqual([]);
    expect(toText(list)).toContain('video, fuori dal totale');
    expect(toText(list)).toContain('2. ');
  });

  it('LAB-27: il testo da copiare ha solo numeri e parole', () => {
    const text = toText([series(9, 10)]);
    expect(text).toContain('Squat, di lato: 1 serie, errori 1 su 10, da completare (10 di 50)');
    expect(text).toContain(
      '1. 2026-12-23 10:30 Squat, di lato: contate 9, vere 10. full CPU, camera. ' +
        'Visibile 96%. Analisi/s 21.5 (peggior minuto 19). Riavvii 1. Durata 40 s.',
    );
    expect(toText([series(30, 31, { exercise: 'plank' })])).toContain('contate 30 s, vere 31 s');
  });

  it('LAB-28: serie e soglie restano sul telefono e si azzerano', () => {
    saveSeries(localStorage, series(10, 10));
    saveSeries(localStorage, series(9, 10));
    expect(loadSeries(localStorage).map((s) => s.counted)).toEqual([10, 9]);
    saveThresholds(localStorage, 'squat.lato', { lo: 100, hi: 140 });
    saveThresholds(localStorage, 'squat.diagonale', { lo: 105, hi: 145 });
    saveThresholds(localStorage, 'squat.lato', null);
    expect(loadThresholds(localStorage, 'squat.lato')).toBeNull();
    expect(loadThresholds(localStorage, 'squat.diagonale')).toEqual({ lo: 105, hi: 145 });
    clearSeries(localStorage);
    expect(loadSeries(localStorage)).toEqual([]);
  });

  it('LAB-29: dati rovinati non bloccano la pagina', () => {
    localStorage.setItem('coach-lab.serie', '{');
    localStorage.setItem('coach-lab.soglie', '7');
    expect(loadSeries(localStorage)).toEqual([]);
    expect(loadThresholds(localStorage, 'squat.lato')).toBeNull();
  });
});
