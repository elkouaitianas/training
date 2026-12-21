import { compile } from './compile';
import type { Catalog, Exercise, Step, Workout } from '../model';
import type { Segment } from './types';

const ex = (id: string, secondsPerRep = 2): Exercise => ({
  id,
  name: id,
  spokenName: id,
  description: 'd',
  muscles: ['m'],
  instructions: ['i'],
  commonErrors: ['e'],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep,
  animation: { poses: {}, cycle: [], repsPerCycle: 1, mat: false, focus: [] },
});

const catalog: Catalog = {
  flessioni: ex('flessioni', 2),
  squat: ex('squat', 1.5),
  plank: ex('plank', 2),
  jack: ex('jack', 0.5),
};

const reps = (exerciseId: string, n: number): Step => ({ kind: 'reps', exerciseId, reps: n });
const time = (exerciseId: string, s: number): Step => ({ kind: 'time', exerciseId, seconds: s });

const wk = (over: Partial<Workout> & { blocks: Workout['blocks'] }): Workout => ({
  id: 'w',
  name: 'W',
  description: 'd',
  categories: ['full-body'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: 3,
  transitionSec: 5,
  ...over,
});

const block = (
  steps: Step[],
  rounds = 1,
  restBetweenStepsSec = 0,
  restBetweenRoundsSec = 0,
): Workout['blocks'][number] => ({ rounds, steps, restBetweenStepsSec, restBetweenRoundsSec });

const at = (t: Segment[], i: number): Segment => {
  const s = t[i];
  if (!s) throw new Error(`segmento ${i} assente`);
  return s;
};

/** Sequenza compatta "kind:durataSec". */
const seq = (t: Segment[]) => t.map((s) => `${s.kind}:${s.durationMs / 1000}`);

describe('REQ-WK-07 / REQ-RUN-07 esempio di architettura §5', () => {
  it('2 giri [Flessioni 10, Squat 10], riposo tra giri 30 s: sequenza esatta', () => {
    const w = wk({ blocks: [block([reps('flessioni', 10), reps('squat', 10)], 2, 0, 30)] });
    const t = compile(w, catalog);
    expect(seq(t)).toEqual([
      'countdown:3',
      'exercise:20',
      'transition:5',
      'exercise:15',
      'rest:25',
      'transition:5',
      'exercise:20',
      'transition:5',
      'exercise:15',
    ]);
    expect(t.map((s) => s.exerciseId)).toEqual([
      'flessioni',
      'flessioni',
      'squat',
      'squat',
      'flessioni',
      'flessioni',
      'flessioni',
      'squat',
      'squat',
    ]);
  });
});

describe('REQ-WK-04 countdown', () => {
  const w = (c: number) => wk({ countdownSec: c, blocks: [block([reps('squat', 10)])] });
  it('countdown 3: primo segmento countdown di 3 s con il primo esercizio', () => {
    const t = compile(w(3), catalog);
    expect(t).toHaveLength(2);
    expect(at(t, 0)).toMatchObject({ kind: 'countdown', durationMs: 3000, exerciseId: 'squat' });
    expect(at(t, 0).target).toEqual({ reps: 10 });
  });
  it("countdown 0: nessun countdown, si parte con l'esercizio", () => {
    const t = compile(w(0), catalog);
    expect(seq(t)).toEqual(['exercise:15']);
  });
  it('countdown 10 dura 10000 ms', () => {
    expect(at(compile(w(10), catalog), 0).durationMs).toBe(10000);
  });
});

describe('REQ-WK-04 durata degli esercizi (regola 2)', () => {
  it('reps: reps × secondsPerRep × 1000; target {reps}', () => {
    const t = compile(wk({ countdownSec: 0, blocks: [block([reps('squat', 7)])] }), catalog);
    expect(at(t, 0).durationMs).toBe(10500);
    expect(at(t, 0).target).toEqual({ reps: 7 });
  });
  it('time: seconds × 1000; target {seconds}', () => {
    const t = compile(wk({ countdownSec: 0, blocks: [block([time('plank', 30)])] }), catalog);
    expect(at(t, 0).durationMs).toBe(30000);
    expect(at(t, 0).target).toEqual({ seconds: 30 });
  });
  it('REQ-WK-04: ms per ripetizione arrotondati prima di moltiplicare (7 × 1,2345 s = 8645 ms)', () => {
    // round(1234.5) = 1235 ms per ripetizione; 7 × 1235 = 8645 (non 8641 né 8642)
    const c: Catalog = { x: ex('x', 1.2345) };
    const t = compile(wk({ countdownSec: 0, blocks: [block([reps('x', 7)])] }), c);
    expect(at(t, 0).durationMs).toBe(7 * Math.round(1.2345 * 1000));
    expect(at(t, 0).durationMs).toBe(8645);
  });
  it('arrotonda al ms intero', () => {
    const c: Catalog = { x: ex('x', 0.3333) };
    const t = compile(wk({ countdownSec: 0, blocks: [block([reps('x', 3)])] }), c);
    expect(at(t, 0).durationMs).toBe(999); // 3 × round(333,3) = 3 × 333
    expect(Number.isInteger(at(t, 0).durationMs)).toBe(true);
    const c2: Catalog = { x: ex('x', 0.5004) };
    const t2 = compile(wk({ countdownSec: 0, blocks: [block([reps('x', 1)])] }), c2);
    expect(at(t2, 0).durationMs).toBe(500);
    const c3: Catalog = { x: ex('x', 0.5006) };
    expect(
      at(compile(wk({ countdownSec: 0, blocks: [block([reps('x', 1)])] }), c3), 0).durationMs,
    ).toBe(501);
  });
});

describe('REQ-RUN-07 spazio tra esercizi: rest + transition (T = 5)', () => {
  const between = (R: number, kind: 'steps' | 'rounds') => {
    const b =
      kind === 'steps'
        ? block([time('plank', 20), time('plank', 20)], 1, R, 0)
        : block([time('plank', 20)], 2, 0, R);
    return seq(compile(wk({ countdownSec: 0, blocks: [b] }), catalog)).slice(1, -1);
  };
  for (const kind of ['steps', 'rounds'] as const) {
    it(`R = 0 (${kind}): solo transition 5`, () => {
      expect(between(0, kind)).toEqual(['transition:5']);
    });
    it(`R < T, R = 3 (${kind}): solo transition 5`, () => {
      expect(between(3, kind)).toEqual(['transition:5']);
    });
    it(`R = T (${kind}): solo transition 5`, () => {
      expect(between(5, kind)).toEqual(['transition:5']);
    });
    it(`R = T + 1 (${kind}): rest 1 + transition 5`, () => {
      expect(between(6, kind)).toEqual(['rest:1', 'transition:5']);
    });
    it(`R > T, R = 30 (${kind}): rest 25 + transition 5`, () => {
      expect(between(30, kind)).toEqual(['rest:25', 'transition:5']);
    });
  }
  it('transitionSec diverso da 5 (T = 3, R = 10): rest 7 + transition 3', () => {
    const w = wk({
      countdownSec: 0,
      transitionSec: 3,
      blocks: [block([time('plank', 20), time('plank', 20)], 1, 10, 0)],
    });
    expect(seq(compile(w, catalog)).slice(1, -1)).toEqual(['rest:7', 'transition:3']);
  });
  it('T = 15, R = 15: solo transition 15; R = 16: rest 1 + transition 15', () => {
    const mk = (R: number) =>
      seq(
        compile(
          wk({
            countdownSec: 0,
            transitionSec: 15,
            blocks: [block([time('plank', 20), time('plank', 20)], 1, R, 0)],
          }),
          catalog,
        ),
      ).slice(1, -1);
    expect(mk(15)).toEqual(['transition:15']);
    expect(mk(16)).toEqual(['rest:1', 'transition:15']);
  });
});

describe('REQ-WK-06 intervalli 40 s / 20 s', () => {
  it('lavoro 40 s, riposo tra passi 20 s, T = 5: exercise 40, rest 15, transition 5', () => {
    const w = wk({
      countdownSec: 0,
      blocks: [block([time('jack', 40), time('plank', 40), time('squat', 40)], 1, 20, 0)],
    });
    expect(seq(compile(w, catalog))).toEqual([
      'exercise:40',
      'rest:15',
      'transition:5',
      'exercise:40',
      'rest:15',
      'transition:5',
      'exercise:40',
    ]);
  });
});

describe('REQ-WK-03 passi misti reps/tempo', () => {
  it('target e durate corretti per ogni tipo di passo', () => {
    const w = wk({ countdownSec: 0, blocks: [block([reps('squat', 10), time('plank', 30)])] });
    const t = compile(w, catalog);
    const exs = t.filter((s) => s.kind === 'exercise');
    expect(exs.map((s) => s.target)).toEqual([{ reps: 10 }, { seconds: 30 }]);
    expect(exs.map((s) => s.durationMs)).toEqual([15000, 30000]);
    expect(at(t, 1)).toMatchObject({
      kind: 'transition',
      exerciseId: 'plank',
      target: { seconds: 30 },
    });
  });
});

describe('REQ-WK-05 più blocchi (regola 3: riposo tra blocchi)', () => {
  const w = wk({
    countdownSec: 0,
    blocks: [
      block([time('plank', 20), time('squat', 20)], 2, 0, 30),
      block([reps('jack', 10)], 3, 0, 8),
    ],
  });
  const t = compile(w, catalog);
  it('tra blocchi si usa restBetweenRoundsSec del blocco appena finito (30 → rest 25)', () => {
    expect(seq(t)).toEqual([
      'exercise:20',
      'transition:5',
      'exercise:20',
      'rest:25',
      'transition:5',
      'exercise:20',
      'transition:5',
      'exercise:20',
      // fine blocco 0 → 30 s del blocco 0
      'rest:25',
      'transition:5',
      'exercise:5',
      // tra giri del blocco 1: R = 8 → rest 3
      'rest:3',
      'transition:5',
      'exercise:5',
      'rest:3',
      'transition:5',
      'exercise:5',
    ]);
  });
  it('blockIndex, round, roundsTotal e stepIndex dei segmenti esercizio', () => {
    const e = t.filter((s) => s.kind === 'exercise');
    expect(e.map((s) => [s.blockIndex, s.round, s.roundsTotal, s.stepIndex])).toEqual([
      [0, 1, 2, 0],
      [0, 1, 2, 1],
      [0, 2, 2, 0],
      [0, 2, 2, 1],
      [1, 1, 3, 0],
      [1, 2, 3, 0],
      [1, 3, 3, 0],
    ]);
  });
  it('il riposo tra blocchi usa il blocco precedente, non il successivo', () => {
    const w2 = wk({
      countdownSec: 0,
      blocks: [block([time('plank', 20)], 1, 0, 0), block([time('plank', 20)], 1, 0, 100)],
    });
    expect(seq(compile(w2, catalog))).toEqual(['exercise:20', 'transition:5', 'exercise:20']);
    const w3 = wk({
      countdownSec: 0,
      blocks: [block([time('plank', 20)], 1, 0, 100), block([time('plank', 20)], 1, 0, 0)],
    });
    expect(seq(compile(w3, catalog))).toEqual([
      'exercise:20',
      'rest:95',
      'transition:5',
      'exercise:20',
    ]);
  });
});

describe('REQ-RUN-05 campi dei segmenti non-esercizio (regole 4 e 6)', () => {
  const w = wk({
    blocks: [
      block([reps('flessioni', 10), time('plank', 30)], 2, 10, 30),
      block([reps('squat', 4)], 1, 0, 0),
    ],
  });
  const t = compile(w, catalog);
  it('countdown: esercizio, target, round, stepIndex del primo passo', () => {
    expect(at(t, 0)).toEqual({
      kind: 'countdown',
      durationMs: 3000,
      exerciseId: 'flessioni',
      target: { reps: 10 },
      round: 1,
      roundsTotal: 2,
      blockIndex: 0,
      stepIndex: 0,
    });
  });
  it('rest/transition tra passi: del passo successivo', () => {
    expect(at(t, 2)).toEqual({
      kind: 'rest',
      durationMs: 5000,
      exerciseId: 'plank',
      target: { seconds: 30 },
      round: 1,
      roundsTotal: 2,
      blockIndex: 0,
      stepIndex: 1,
    });
    expect(at(t, 3)).toEqual({
      kind: 'transition',
      durationMs: 5000,
      exerciseId: 'plank',
      target: { seconds: 30 },
      round: 1,
      roundsTotal: 2,
      blockIndex: 0,
      stepIndex: 1,
    });
  });
  it('rest/transition tra giri: round successivo, stepIndex 0', () => {
    expect(at(t, 5)).toEqual({
      kind: 'rest',
      durationMs: 25000,
      exerciseId: 'flessioni',
      target: { reps: 10 },
      round: 2,
      roundsTotal: 2,
      blockIndex: 0,
      stepIndex: 0,
    });
    expect(at(t, 6)).toEqual({
      kind: 'transition',
      durationMs: 5000,
      exerciseId: 'flessioni',
      target: { reps: 10 },
      round: 2,
      roundsTotal: 2,
      blockIndex: 0,
      stepIndex: 0,
    });
  });
  it('rest/transition tra blocchi: blocco successivo, round 1', () => {
    const i = t.findIndex((s) => s.blockIndex === 1);
    expect(at(t, i)).toEqual({
      kind: 'rest',
      durationMs: 25000,
      exerciseId: 'squat',
      target: { reps: 4 },
      round: 1,
      roundsTotal: 1,
      blockIndex: 1,
      stepIndex: 0,
    });
    expect(at(t, i + 1)).toEqual({
      kind: 'transition',
      durationMs: 5000,
      exerciseId: 'squat',
      target: { reps: 4 },
      round: 1,
      roundsTotal: 1,
      blockIndex: 1,
      stepIndex: 0,
    });
  });
  it("il target dei segmenti non è lo stesso oggetto di quello dell'esercizio", () => {
    expect(at(t, 2).target).not.toBe(at(t, 3).target);
  });
});

describe('REQ-WK-07 fine allenamento', () => {
  it("l'ultimo segmento è un esercizio: nessun riposo né transizione finale", () => {
    const w = wk({ blocks: [block([reps('squat', 5)], 3, 10, 40)] });
    const t = compile(w, catalog);
    expect(at(t, t.length - 1).kind).toBe('exercise');
    expect(t.filter((s) => s.kind === 'exercise')).toHaveLength(3);
  });
  it('un solo passo, un giro, senza countdown: un solo segmento', () => {
    const w = wk({ countdownSec: 0, blocks: [block([time('plank', 30)], 1, 60, 60)] });
    expect(seq(compile(w, catalog))).toEqual(['exercise:30']);
  });
});

describe('REQ-WK-05 durate intere e positive (regola 8)', () => {
  it('tutti i segmenti hanno durata intera > 0', () => {
    const c: Catalog = { x: ex('x', 0.777) };
    const w = wk({
      blocks: [block([reps('x', 13), time('x', 7)], 3, 6, 9), block([reps('x', 1)], 2, 0, 600)],
    });
    for (const s of compile(w, c)) {
      expect(Number.isInteger(s.durationMs)).toBe(true);
      expect(s.durationMs).toBeGreaterThan(0);
    }
  });
});

describe('T-102 regola 7: esercizio mancante dal catalogo', () => {
  it('esercizio mancante dal catalogo: Error con id e posizione', () => {
    const w = wk({ blocks: [block([reps('squat', 5)]), block([reps('sconosciuto', 5)])] });
    expect(() => compile(w, catalog)).toThrow(/sconosciuto.*blocco 2, passo 1/);
  });
  it('chiavi ereditate (toString) non contano come esercizi', () => {
    const w = wk({ blocks: [block([reps('toString', 5)])] });
    expect(() => compile(w, catalog)).toThrow(Error);
  });
});

describe('REQ-WK-05 / T-102 criterio 2: purezza', () => {
  it('non modifica il workout né il catalogo e dà lo stesso risultato', () => {
    const w = wk({ blocks: [block([reps('squat', 5), time('plank', 20)], 2, 8, 30)] });
    const wCopy = JSON.stringify(w);
    const cCopy = JSON.stringify(catalog);
    const a = compile(w, catalog);
    const b = compile(w, catalog);
    expect(a).toEqual(b);
    expect(JSON.stringify(w)).toBe(wCopy);
    expect(JSON.stringify(catalog)).toBe(cCopy);
  });
});
