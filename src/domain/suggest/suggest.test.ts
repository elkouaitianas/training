import * as fc from 'fast-check';
import { compile, plannedDurationMs } from '../compiler';
import { LIMITS } from '../model';
import type { Catalog, Category, Exercise, Workout } from '../model';
import { suggest } from './suggest';

const ex = (id: string, secondsPerRep: number): Exercise => ({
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
const catalog: Catalog = { a: ex('a', 2), slow: ex('slow', 3.001) };

interface Opts {
  id?: string;
  categories?: Category[];
  stepSec?: number;
  countdownSec?: number;
  restRounds?: number;
}

/** Un blocco per elemento di `rounds`, un solo passo "a" a tempo per blocco. */
const wk = (rounds: number[], o: Opts = {}): Workout => ({
  id: o.id ?? 'w',
  name: 'W',
  description: 'd',
  categories: o.categories ?? ['full-body'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: o.countdownSec ?? 3,
  transitionSec: 5,
  blocks: rounds.map((r) => ({
    rounds: r,
    steps: [{ kind: 'time' as const, exerciseId: 'a', seconds: o.stepSec ?? 30 }],
    restBetweenStepsSec: 0,
    restBetweenRoundsSec: o.restRounds ?? 30,
  })),
});

/** Copia attesa: stessi dati, giri cambiati. */
const withRounds = (w: Workout, rounds: number[]): Workout => ({
  ...w,
  blocks: w.blocks.map((b, i) => ({ ...b, rounds: rounds[i] as number })),
});

const MIN = 60_000;
const dur = (w: Workout) => plannedDurationMs(compile(w, catalog));

function deepFreeze<T>(v: T): T {
  if (typeof v === 'object' && v !== null) {
    for (const k of Object.keys(v)) deepFreeze((v as Record<string, unknown>)[k]);
    Object.freeze(v);
  }
  return v;
}

// Con countdown 3 s, passo 30 s, riposo giri 30 s, un blocco: durata = 60·N − 27 s.
describe('REQ-SUG-01: adattamento dei giri a 5, 10, 20, 45 minuti', () => {
  const base = wk([4]);

  it.each([
    [5, 5, 273_000, -27_000],
    [10, 10, 573_000, -27_000],
    [20, 20, 1_173_000, -27_000],
  ])('REQ-SUG-01: %i minuti -> %i giri', (minutes, rounds, plannedMs, deltaMs) => {
    expect(suggest(minutes, [base], catalog)).toEqual({
      workout: withRounds(base, [rounds]),
      base,
      plannedMs,
      deltaMs,
      withinTolerance: true,
    });
  });

  it('REQ-SUG-01: 45 minuti con passo da 120 s -> 18 giri', () => {
    // 3 + 18·120 + 17·30 = 2673 s
    const w = wk([4], { stepSec: 120 });
    expect(suggest(45, [w], catalog)).toEqual({
      workout: withRounds(w, [18]),
      base: w,
      plannedMs: 2_673_000,
      deltaMs: -27_000,
      withinTolerance: true,
    });
  });

  it('REQ-SUG-01: con più blocchi scala tutti i blocchi insieme (12 minuti da [2,4] a [4,8])', () => {
    const w = wk([2, 4]);
    expect(suggest(12, [w], catalog)).toEqual({
      workout: withRounds(w, [4, 8]),
      base: w,
      plannedMs: 693_000,
      deltaMs: -27_000,
      withinTolerance: true,
    });
  });

  it('REQ-SUG-01: se i giri originali sono già i migliori, restituisce gli stessi giri', () => {
    const w = wk([10]);
    const s = suggest(10, [w], catalog);
    expect(s).toEqual({
      workout: w,
      base: w,
      plannedMs: 573_000,
      deltaMs: -27_000,
      withinTolerance: true,
    });
  });
});

describe('REQ-SUG-01: categoria', () => {
  // cardio: 60N−27 s (N=10 -> 573 s, scarto 27 s). core: 80N−27 s (N=8 -> 613 s, scarto 13 s).
  const cardio = wk([4], { id: 'cardio', categories: ['cardio', 'full-body'] });
  const core = wk([4], { id: 'core', categories: ['core'], stepSec: 50 });

  it('REQ-SUG-01: senza categoria vince il workout con la durata più vicina', () => {
    expect(suggest(10, [cardio, core], catalog)).toEqual({
      workout: withRounds(core, [8]),
      base: core,
      plannedMs: 613_000,
      deltaMs: 13_000,
      withinTolerance: true,
    });
  });

  it('REQ-SUG-01: la categoria esclude un workout più vicino', () => {
    expect(suggest(10, [cardio, core], catalog, 'cardio')).toEqual({
      workout: withRounds(cardio, [10]),
      base: cardio,
      plannedMs: 573_000,
      deltaMs: -27_000,
      withinTolerance: true,
    });
  });

  it('REQ-SUG-01: la categoria vale anche se non è la prima del workout', () => {
    expect(suggest(10, [cardio, core], catalog, 'full-body')?.base).toBe(cardio);
    expect(suggest(10, [core, cardio], catalog, 'core')?.base).toBe(core);
  });

  it('REQ-SUG-01: categoria senza workout -> null', () => {
    expect(suggest(10, [cardio, core], catalog, 'mobilita')).toBeNull();
  });

  it('REQ-SUG-01: nessun workout -> null', () => {
    expect(suggest(10, [], catalog)).toBeNull();
    expect(suggest(10, [], catalog, 'core')).toBeNull();
  });
});

describe('REQ-SUG-01: minuti non validi', () => {
  it.each([0, -5, 2.5, 0.1, NaN, Infinity, -Infinity])('REQ-SUG-01: minutes=%s -> null', (m) => {
    expect(suggest(m, [wk([4])], catalog)).toBeNull();
  });

  it('REQ-SUG-01: 1 minuto è valido', () => {
    expect(suggest(1, [wk([4])], catalog)).not.toBeNull();
  });
});

describe("REQ-SUG-01: l'originale non cambia mai", () => {
  it('REQ-SUG-01: workout e catalogo congelati e invariati; la copia non condivide i blocchi', () => {
    const w = wk([2, 4]);
    const list = [w];
    const before = JSON.stringify(list);
    deepFreeze(list);
    const cat = deepFreeze({ a: ex('a', 2) });
    const s = suggest(30, list, cat);
    expect(s).not.toBeNull();
    expect(JSON.stringify(list)).toBe(before);
    expect(s?.base).toBe(w);
    expect(s?.workout).not.toBe(w);
    expect(s?.workout.id).toBe(w.id);
    expect(s?.workout.blocks).not.toBe(w.blocks);
    expect(s?.workout.blocks[0]).not.toBe(w.blocks[0]);
    expect(s?.workout.blocks[0]?.steps).not.toBe(w.blocks[0]?.steps);
    expect(s?.workout.blocks[0]?.steps[0]).not.toBe(w.blocks[0]?.steps[0]);
    expect(s?.workout.blocks.map((b) => b.rounds)).not.toEqual([2, 4]);
  });

  it("REQ-SUG-01: modificare la copia non tocca l'originale", () => {
    const w = wk([4]);
    const before = structuredClone(w);
    const s = suggest(20, [w], catalog);
    const copy = s?.workout as Workout;
    copy.blocks[0]!.rounds = 99;
    copy.blocks[0]!.steps[0] = { kind: 'time', exerciseId: 'x', seconds: 1 };
    copy.blocks.push(copy.blocks[0]!);
    expect(w).toEqual(before);
  });

  it("REQ-SUG-01: la copia mantiene tutti gli altri campi dell'originale", () => {
    const w = wk([4], { id: 'xyz', categories: ['core', 'cardio'] });
    const s = suggest(20, [w], catalog);
    expect(s?.workout).toEqual(withRounds(w, [20]));
  });
});

describe('REQ-SUG-01: almeno 1 giro e limiti dei giri', () => {
  it('REQ-SUG-01: 1 minuto con giri molto lunghi -> 1 giro (mai 0), fuori tolleranza', () => {
    const w = wk([4], { stepSec: 300 });
    // 3 + 300 = 303 s
    expect(suggest(1, [w], catalog)).toEqual({
      workout: withRounds(w, [1]),
      base: w,
      plannedMs: 303_000,
      deltaMs: 243_000,
      withinTolerance: false,
    });
  });

  it('REQ-SUG-01: un blocco con 1 giro resta a 1 giro anche scalando verso il basso', () => {
    const w = wk([1, 20], { stepSec: 100 });
    const s = suggest(5, [w], catalog);
    expect(s?.workout.blocks.map((b) => b.rounds)).toEqual([1, 2]);
  });

  it('REQ-SUG-01: i giri non superano mai LIMITS.rounds.max (20)', () => {
    const w = wk([10]);
    const s = suggest(600, [w], catalog);
    expect(LIMITS.rounds.max).toBe(20);
    expect(s?.workout.blocks[0]?.rounds).toBe(20);
    expect(s?.plannedMs).toBe(1_173_000);
    expect(s?.withinTolerance).toBe(false);
  });

  it('REQ-SUG-01: fattore massimo 5 (2 giri non vanno oltre 10)', () => {
    const w = wk([2], { stepSec: 30 });
    const s = suggest(30, [w], catalog);
    expect(s?.workout.blocks[0]?.rounds).toBe(10);
    expect(s?.plannedMs).toBe(573_000);
  });

  it('REQ-SUG-01: fattore minimo 0.1 (20 giri scendono al massimo a 2)', () => {
    const w = wk([20]);
    const s = suggest(1, [w], catalog);
    expect(s?.workout.blocks[0]?.rounds).toBe(2);
    expect(s?.plannedMs).toBe(93_000);
  });

  it('REQ-SUG-01: arrotondamento al giro più vicino, non per difetto ([1,2] a 5 minuti -> [2,3])', () => {
    // f=1.5 dà round(1.5)=2 e round(3)=3 -> [2,3]: 270 s, scarto -30 s, somma differenze 2.
    // Con floor [2,3] non esiste: resterebbe [2,4] (330 s, +30 s, somma 3), cioè un altro risultato.
    const w = wk([1, 2], { countdownSec: 0 });
    expect(suggest(5, [w], catalog)).toEqual({
      workout: withRounds(w, [2, 3]),
      base: w,
      plannedMs: 270_000,
      deltaMs: -30_000,
      withinTolerance: true,
    });
  });
});

it('REQ-SUG-01: arrotondamento al giro più vicino, non per eccesso (11 giri a 1 minuto -> 1 giro)', () => {
  // Con f=0.1 round(1.1)=1 (ceil darebbe 2 e il giro singolo da 60 s non sarebbe raggiungibile).
  const w = wk([11], { countdownSec: 0, stepSec: 60 });
  expect(suggest(1, [w], catalog)).toEqual({
    workout: withRounds(w, [1]),
    base: w,
    plannedMs: 60_000,
    deltaMs: 0,
    withinTolerance: true,
  });
});

describe('REQ-SUG-01: tolleranza di 2 minuti', () => {
  it('REQ-SUG-01: scarto di +120000 ms esatti -> entro la tolleranza', () => {
    const w = wk([1], { stepSec: 177 }); // 180 s per 1 minuto richiesto
    const s = suggest(1, [w], catalog);
    expect(s?.deltaMs).toBe(120_000);
    expect(s?.withinTolerance).toBe(true);
  });

  it('REQ-SUG-01: scarto di +121000 ms -> fuori tolleranza ma restituito', () => {
    const w = wk([1], { stepSec: 178 });
    expect(suggest(1, [w], catalog)).toEqual({
      workout: w,
      base: w,
      plannedMs: 181_000,
      deltaMs: 121_000,
      withinTolerance: false,
    });
  });

  it('REQ-SUG-01: scarto di +120060 ms (oltre di un soffio) -> fuori tolleranza', () => {
    // 60 ripetizioni da 3001 ms = 180060 ms, nessun countdown.
    const w: Workout = {
      ...wk([1], { countdownSec: 0 }),
      blocks: [
        {
          rounds: 1,
          steps: [{ kind: 'reps', exerciseId: 'slow', reps: 60 }],
          restBetweenStepsSec: 0,
          restBetweenRoundsSec: 30,
        },
      ],
    };
    const s = suggest(1, [w], catalog);
    expect(s?.deltaMs).toBe(120_060);
    expect(s?.withinTolerance).toBe(false);
  });

  it('REQ-SUG-01: scarto di -120000 ms esatti -> entro la tolleranza', () => {
    // 5 giri × 72 s + 4 × 30 s = 480 s, richiesti 10 minuti.
    const w = wk([1], { stepSec: 72, countdownSec: 0 });
    const s = suggest(10, [w], catalog);
    expect(s).toEqual({
      workout: withRounds(w, [5]),
      base: w,
      plannedMs: 480_000,
      deltaMs: -120_000,
      withinTolerance: true,
    });
  });

  it('REQ-SUG-01: scarto di -125000 ms -> fuori tolleranza', () => {
    const w = wk([1], { stepSec: 71, countdownSec: 0 }); // 5·71 + 120 = 475 s
    const s = suggest(10, [w], catalog);
    expect(s?.plannedMs).toBe(475_000);
    expect(s?.deltaMs).toBe(-125_000);
    expect(s?.withinTolerance).toBe(false);
  });
});

describe('REQ-SUG-01: spareggi', () => {
  // countdown 0, passo 30 s, riposo 30 s: durata = 60N − 30 s. Con 6 minuti N=6 (330 s) e N=7 (390 s) distano 30 s.
  const o = { countdownSec: 0 };

  it("REQ-SUG-01: a parità di scarto vince la variante con i giri più vicini all'originale (6 giri)", () => {
    const w = wk([6], o);
    expect(suggest(6, [w], catalog)).toEqual({
      workout: w,
      base: w,
      plannedMs: 330_000,
      deltaMs: -30_000,
      withinTolerance: true,
    });
  });

  it("REQ-SUG-01: a parità di scarto vince la variante con i giri più vicini all'originale (7 giri)", () => {
    const w = wk([7], o);
    expect(suggest(6, [w], catalog)).toEqual({
      workout: w,
      base: w,
      plannedMs: 390_000,
      deltaMs: 30_000,
      withinTolerance: true,
    });
  });

  it('REQ-SUG-01: spareggio con originale a 4 giri: 6 (distanza 2) batte 7 (distanza 3)', () => {
    const w = wk([4], o);
    const s = suggest(6, [w], catalog);
    expect(s?.workout.blocks[0]?.rounds).toBe(6);
    expect(s?.deltaMs).toBe(-30_000);
  });

  it('REQ-SUG-01: spareggio con originale a 9 giri: 7 (distanza 2) batte 6 (distanza 3)', () => {
    const w = wk([9], o);
    const s = suggest(6, [w], catalog);
    expect(s?.workout.blocks[0]?.rounds).toBe(7);
    expect(s?.deltaMs).toBe(30_000);
  });

  it("REQ-SUG-01: a parità di scarto e di distanza vince il primo dell'elenco", () => {
    const a = wk([6], { ...o, id: 'a' });
    const b = wk([6], { ...o, id: 'b' });
    expect(suggest(6, [a, b], catalog)?.base).toBe(a);
    expect(suggest(6, [b, a], catalog)?.base).toBe(b);
  });

  it('REQ-SUG-01: a parità di scarto, il workout con i giri più vicini batte quello che lo precede', () => {
    const lontano = wk([12], { ...o, id: 'lontano' });
    const vicino = wk([6], { ...o, id: 'vicino' });
    const s = suggest(6, [lontano, vicino], catalog);
    expect(s?.base).toBe(vicino);
    expect(s?.workout.blocks[0]?.rounds).toBe(6);
  });

  it('REQ-SUG-01: il pareggio tra workout diversi con stessa durata non scambia id né copia', () => {
    const a = wk([6], { ...o, id: 'a' });
    const s = suggest(6, [a, wk([6], { ...o, id: 'b' })], catalog);
    expect(s?.workout.id).toBe('a');
  });

  it('REQ-SUG-01: la somma delle differenze conta tutti i blocchi (solo primo blocco darebbe [1,1])', () => {
    // [1,3], 2 minuti: [1,1] (90 s) e [1,2] (150 s) distano 30 s. Somme: 2 e 1 -> [1,2].
    const w = wk([1, 3], o);
    expect(suggest(2, [w], catalog)).toEqual({
      workout: withRounds(w, [1, 2]),
      base: w,
      plannedMs: 150_000,
      deltaMs: 30_000,
      withinTolerance: true,
    });
  });

  it('REQ-SUG-01: lo spareggio usa la somma e non il massimo delle differenze', () => {
    // [2,3], 3 minuti: [1,2] (150 s) e [2,2] (210 s) distano 30 s. Somme: 2 e 1 (massimi: 1 e 1) -> [2,2].
    const w = wk([2, 3], o);
    expect(suggest(3, [w], catalog)).toEqual({
      workout: withRounds(w, [2, 2]),
      base: w,
      plannedMs: 210_000,
      deltaMs: 30_000,
      withinTolerance: true,
    });
  });
});

describe('REQ-SUG-01: proprietà', () => {
  it("REQ-SUG-01: per ogni caso valido i giri sono in [1,20], l'originale è incluso e i campi sono coerenti", async () => {
    const blocks = fc.array(fc.integer({ min: 1, max: 20 }), { minLength: 1, maxLength: 3 });
    await fc.assert(
      fc.property(
        blocks,
        fc.integer({ min: 5, max: 120 }),
        fc.integer({ min: 1, max: 90 }),
        (rounds, stepSec, minutes) => {
          const w = wk(rounds, { stepSec });
          const before = JSON.stringify(w);
          const s = suggest(minutes, [w], catalog);
          expect(s).not.toBeNull();
          if (!s) return;
          expect(JSON.stringify(w)).toBe(before);
          expect(s.base).toBe(w);
          expect(s.workout.id).toBe(w.id);
          for (const b of s.workout.blocks) {
            expect(b.rounds).toBeGreaterThanOrEqual(1);
            expect(b.rounds).toBeLessThanOrEqual(20);
          }
          expect(s.plannedMs).toBe(dur(s.workout));
          expect(s.deltaMs).toBe(s.plannedMs - minutes * MIN);
          expect(s.withinTolerance).toBe(Math.abs(s.deltaMs) <= 2 * MIN);
          expect(Math.abs(s.deltaMs)).toBeLessThanOrEqual(Math.abs(dur(w) - minutes * MIN));
        },
      ),
      { numRuns: 100 },
    );
  });
});
