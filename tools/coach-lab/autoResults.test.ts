import { describe, expect, it } from 'vitest';
import { createTally } from '../../src/domain/coach/count';
import {
  describe as line,
  describeReasons,
  freeTotals,
  totals,
  toText,
  viewLabel,
  type Series,
} from './results';

const series: Series = {
  at: '2026-12-24T10:00:00.000Z',
  exercise: 'squat',
  view: 'auto',
  seen: 'fronte',
  model: 'full',
  delegate: 'GPU',
  source: 'camera',
  counted: 10,
  before: 7,
  real: 10,
  restarts: 0,
  visiblePct: 90,
  fps: 18,
  fpsWorst: 18,
  durationS: 30,
};

describe('risultati della vista automatica', () => {
  it('LAB-106: i due conteggi, la vista riconosciuta e i motivi', () => {
    expect(line(series)).toContain(
      'Squat, automatica (riconosciuta: di fronte o di spalle): contate 10 (metodo di prima 7), vere 10.',
    );
    expect(viewLabel({ ...series, exercise: 'flessioni' })).toBe(
      'automatica (riconosciuta: di fronte)',
    );
    const tally = createTally();
    tally.push(0, { angle: 50 });
    tally.push(50, { angle: null, skip: 'vista' });
    const reasons = { ...tally.result({ lo: 72, hi: 90 }), rejected: { 'mani a terra': 2 } };
    expect(describeReasons({ ...series, reasons })).toBe(
      'Fotogrammi: usati 50%, nessuna persona 0%; punti non visibili 0%; scheletro 0%, ' +
        'postura 0%, di testa o di piedi 50%; segnale 0,50 – 0,50; scartate: mani a terra 2; ' +
        'soglie 0,72 e 0,90.',
    );
    // Le flessioni riconosciute di lato restano in gradi.
    const side = { ...series, exercise: 'flessioni', seen: 'lato' as const, reasons };
    expect(describeReasons(side)).toContain('soglie 72° e 90°.');
  });

  it('LAB-107: i movimenti liberi hanno un totale a parte, fuori dagli errori', () => {
    const free: Series = { ...series, free: true, counted: 1, before: 3, real: 0 };
    const list = [series, free, free, { ...free, source: 'video' as const }];
    expect(totals(list)).toEqual([
      {
        label: 'Squat, automatica',
        series: 1,
        real: 10,
        errors: 0,
        outcome: 'da completare (10 di 50)',
      },
    ]);
    const summary =
      'Movimenti liberi, Squat, automatica: 2 prove, conteggi falsi 2 (metodo di prima 6)';
    expect(freeTotals(list)).toEqual([summary]);
    expect(toText(list)).toContain(summary);
    expect(line(free)).toContain('movimenti liberi, conteggi falsi 1 (metodo di prima 3).');
    // Nelle viste di prima non c'è un secondo metodo.
    const old = { ...free, view: 'lato' as const };
    delete old.before;
    expect(freeTotals([old])).toEqual([
      'Movimenti liberi, Squat, di lato: 1 prova, conteggi falsi 1',
    ]);
  });
});
