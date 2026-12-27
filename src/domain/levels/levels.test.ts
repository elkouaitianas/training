import * as fc from 'fast-check';
import { LIMITS, validateWorkout } from '../model';
import type { Catalog, Exercise, Level, Step, Workout } from '../model';
import {
  adaptWorkout,
  choose,
  easier,
  harder,
  resolveExercise,
  scaleOf,
  type LevelChoice,
} from './levels';

const LEVEL = { P: 'principiante', I: 'intermedio', A: 'avanzato' } as const;
type L = keyof typeof LEVEL;

const ex = (id: string, level: Level, extra: Partial<Exercise> = {}): Exercise => ({
  id,
  name: id,
  spokenName: id,
  description: 'd',
  muscles: ['m'],
  instructions: ['i'],
  commonErrors: ['e'],
  level,
  equipment: 'nessuna',
  secondsPerRep: 2,
  animation: { poses: {}, cycle: [], repsPerCycle: 1, mat: false, focus: [] },
  ...extra,
});

/** Una scala: id = prefisso + posizione, livelli dati come stringa (es. "PIA"). */
const scale = (prefix: string, levels: string): Exercise[] =>
  [...levels].map((l, i) =>
    ex(`${prefix}${i}`, LEVEL[l as L], {
      ...(i > 0 ? { easierId: `${prefix}${i - 1}` } : {}),
      ...(i < levels.length - 1 ? { harderId: `${prefix}${i + 1}` } : {}),
    }),
  );

const toCatalog = (list: Exercise[]): Catalog => Object.fromEntries(list.map((e) => [e.id, e]));
const only = (levels: string): Catalog => toCatalog(scale('x', levels));
const choice = (level: L, ...chosen: string[]): LevelChoice => ({ level: LEVEL[level], chosen });

const reps = (exerciseId: string, n = 10): Step => ({ kind: 'reps', exerciseId, reps: n });
const time = (exerciseId: string, seconds = 30): Step => ({ kind: 'time', exerciseId, seconds });

const workout = (...blocks: Step[][]): Workout => ({
  id: 'w',
  name: 'W',
  description: 'd',
  categories: ['core'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: 3,
  transitionSec: 5,
  blocks: blocks.map((steps) => ({
    rounds: 2,
    steps,
    restBetweenStepsSec: 0,
    restBetweenRoundsSec: 30,
  })),
});

const ids = (w: Workout, block = 0): string[] => w.blocks[block]!.steps.map((s) => s.exerciseId);

function deepFreeze<T>(v: T): T {
  if (typeof v === 'object' && v !== null) {
    Object.values(v).forEach(deepFreeze);
    Object.freeze(v);
  }
  return v;
}

describe('REQ-LEV-02: scale', () => {
  const c = toCatalog([...scale('x', 'PPIA'), ex('solo', 'principiante')]);

  it.each(['x0', 'x1', 'x2', 'x3'])('REQ-LEV-02: scaleOf(%s) va dal facile al difficile', (id) => {
    expect(scaleOf(id, c)).toEqual(['x0', 'x1', 'x2', 'x3']);
  });

  it('REQ-LEV-02: senza legami la scala ha un solo elemento; id sconosciuto, nessuno', () => {
    expect(scaleOf('solo', c)).toEqual(['solo']);
    expect(scaleOf('boh', c)).toEqual([]);
    expect(scaleOf('constructor', c)).toEqual([]);
  });

  it('REQ-LEV-02: legami rotti o ciclici non bloccano', () => {
    const broken = toCatalog([ex('a', 'principiante', { harderId: 'zz', easierId: 'yy' })]);
    expect(scaleOf('a', broken)).toEqual(['a']);
    const loop = toCatalog([
      ex('a', 'principiante', { harderId: 'b', easierId: 'b' }),
      ex('b', 'principiante', { harderId: 'a', easierId: 'a' }),
    ]);
    expect(scaleOf('a', loop)).toEqual(['b', 'a']);
  });

  it('REQ-LEV-02: easier e harder danno il vicino, o niente agli estremi', () => {
    expect([easier('x0', c), easier('x2', c), easier('solo', c), easier('boh', c)]).toEqual([
      undefined,
      'x1',
      undefined,
      undefined,
    ]);
    expect([harder('x3', c), harder('x1', c), harder('solo', c), harder('boh', c)]).toEqual([
      undefined,
      'x2',
      undefined,
      undefined,
    ]);
  });

  it('REQ-LEV-02: choose sostituisce la scelta della stessa scala e tiene le altre', () => {
    const before = Object.freeze(['x1', 'solo', 'ignoto']);
    expect(choose(before, 'x3', c)).toEqual(['solo', 'ignoto', 'x3']);
    expect(choose(before, 'solo', c)).toEqual(['x1', 'ignoto', 'solo']);
    expect(choose([], 'x0', c)).toEqual(['x0']);
  });

  it('REQ-LEV-02: choose non aggiunge un id sconosciuto', () => {
    const before = ['x1'];
    const after = choose(before, 'boh', c);
    expect(after).toEqual(['x1']);
    expect(after).not.toBe(before);
  });
});

describe('REQ-LEV-01: variante per livello', () => {
  // Scala (livelli dal basso), esercizio originale, variante attesa per P, I, A.
  it.each([
    ['P', 0, 0, 0, 0],
    ['I', 0, 0, 0, 0],
    ['A', 0, 0, 0, 0],
    ['PIA', 0, 0, 1, 2],
    ['PIA', 2, 0, 1, 2],
    // Manca il livello dell'utente: il più alto sotto.
    ['PPA', 0, 0, 0, 2],
    ['PPA', 2, 1, 1, 2],
    ['PII', 0, 0, 1, 1],
    // Non c'è niente al livello o sotto: la più facile, anche se non è la più vicina.
    ['IIA', 1, 0, 1, 2],
    ['AAA', 2, 0, 0, 2],
    ['IAA', 2, 0, 0, 2],
    // Più varianti dello stesso livello: la più vicina all'originale.
    ['PPIA', 0, 0, 2, 3],
    ['PPIA', 3, 1, 2, 3],
    ['PIIA', 0, 0, 1, 3],
    ['PIIA', 3, 0, 2, 3],
    ['PPPA', 2, 2, 2, 3],
    // A parità di distanza: la più facile.
    ['IPIA', 1, 1, 0, 3],
  ])('REQ-LEV-01: scala %s, da x%i → P x%i, I x%i, A x%i', (levels, from, p, i, a) => {
    const c = only(levels);
    const got = (['P', 'I', 'A'] as const).map((l) => resolveExercise(`x${from}`, choice(l), c));
    expect(got).toEqual([`x${p}`, `x${i}`, `x${a}`]);
  });

  it('REQ-LEV-02: la scelta prevale sul livello; ignora id sconosciuti e altre scale', () => {
    const c = toCatalog([...scale('x', 'PIA'), ...scale('y', 'PI')]);
    expect(resolveExercise('x0', choice('P', 'boh', 'y1', 'x2'), c)).toBe('x2');
    expect(resolveExercise('x2', choice('A', 'x0'), c)).toBe('x0');
    expect(resolveExercise('x0', choice('I', 'boh', 'y0'), c)).toBe('x1');
  });

  it('REQ-LEV-02: con due scelte nella stessa scala vale l’ultima, senza cambiare l’elenco', () => {
    const chosen = Object.freeze(['x2', 'x1']);
    expect(resolveExercise('x0', { level: 'principiante', chosen }, only('PIA'))).toBe('x1');
  });

  it('REQ-LEV-01: un id sconosciuto resta com’è', () => {
    expect(resolveExercise('boh', choice('A'), only('PI'))).toBe('boh');
  });
});

describe('REQ-LEV-01: adattare un workout', () => {
  it('REQ-LEV-01: copia adattata, originale intatto; a pari ritmo le quantità restano', () => {
    const c = only('PIA');
    const w = deepFreeze(workout([reps('x0', 7)], [time('x0', 33)]));
    const got = adaptWorkout(w, choice('I'), c);
    expect(got).toEqual(workout([reps('x1', 7)], [time('x1', 33)]));
    expect(w).toEqual(workout([reps('x0', 7)], [time('x0', 33)]));
  });

  it('REQ-LEV-01: la copia non condivide elenchi né passi con l’originale', () => {
    const w = workout([reps('x0'), reps('boh')]);
    const got = adaptWorkout(w, choice('P'), only('P'));
    expect(got).toEqual(w);
    expect(got.categories).not.toBe(w.categories);
    expect(got.blocks[0]).not.toBe(w.blocks[0]);
    expect(got.blocks[0]!.steps[0]).not.toBe(w.blocks[0]!.steps[0]);
    expect(got.blocks[0]!.steps[1]).not.toBe(w.blocks[0]!.steps[1]);
  });

  it('REQ-LEV-01: gli originali non ancora adattati contano come usati', () => {
    const got = adaptWorkout(workout([reps('x0'), reps('x1')]), choice('I'), only('PI'));
    expect(ids(got)).toEqual(['x0', 'x1']);
  });

  it('REQ-LEV-01: le varianti già assegnate contano come usate', () => {
    // x0 va al primo passo: il secondo prende la più facile rimasta.
    const got = adaptWorkout(workout([reps('x1'), reps('x2')]), choice('P'), only('PII'));
    expect(ids(got)).toEqual(['x0', 'x1']);
  });

  it('REQ-LEV-01: se la variante è usata, prova la successiva più adatta', () => {
    const c = only('PIIA');
    // x0 vorrebbe x1 (vicina), occupata: prende x2, stesso livello.
    expect(ids(adaptWorkout(workout([reps('x0'), reps('x1')]), choice('I'), c))).toEqual([
      'x2',
      'x1',
    ]);
    // Occupati tutti gli intermedi: scende di livello, cioè resta x0.
    expect(
      ids(adaptWorkout(workout([reps('x0'), reps('x1'), reps('x2')]), choice('I'), c)),
    ).toEqual(['x0', 'x1', 'x2']);
    // Verso il basso: x3 per un principiante; x0 è usata, la più facile rimasta è x1.
    expect(ids(adaptWorkout(workout([reps('x0'), reps('x3')]), choice('P'), c))).toEqual([
      'x0',
      'x1',
    ]);
  });

  it('REQ-LEV-02: una scelta già usata cede al livello', () => {
    const got = adaptWorkout(workout([reps('x0'), reps('x2')]), choice('P', 'x2'), only('PIA'));
    expect(ids(got)).toEqual(['x0', 'x2']);
  });

  it('REQ-LEV-01: i doppioni del workout originale restano uguali tra loro', () => {
    const w = workout([reps('x0', 8), reps('x0', 9)], [reps('x0')]);
    const got = adaptWorkout(w, choice('I'), only('PI'));
    expect(ids(got)).toEqual(['x1', 'x1']);
    expect(ids(got, 1)).toEqual(['x1']);
  });

  it('REQ-LEV-01: il vincolo sui doppioni vale dentro il blocco', () => {
    const got = adaptWorkout(workout([reps('x0')], [reps('x1')]), choice('I'), only('PI'));
    expect([ids(got), ids(got, 1)]).toEqual([['x1'], ['x1']]);
  });

  it('REQ-LEV-01: una variante con il tappetino lo aggiunge al workout', () => {
    const [a, b] = scale('x', 'PI') as [Exercise, Exercise];
    const c = toCatalog([a, { ...b, equipment: 'tappetino' }]);
    const w = workout([reps('boh')], [reps('x0'), reps('boh')]);
    expect(adaptWorkout(w, choice('I'), c).equipment).toBe('tappetino');
    expect(adaptWorkout(w, choice('P'), c).equipment).toBe('nessuna');
    const mat: Workout = { ...w, equipment: 'tappetino' };
    expect(adaptWorkout(mat, choice('P'), c).equipment).toBe('tappetino');
  });
});

describe('REQ-LEV-01: cambio di misura', () => {
  /** x0 (P, ritmo `from`) → x1 (I) con la misura e il ritmo dati. */
  const pair = (from: number, extra: Partial<Exercise>): Catalog => {
    const [a, b] = scale('x', 'PI') as [Exercise, Exercise];
    return toCatalog([
      { ...a, secondsPerRep: from },
      { ...b, ...extra },
    ]);
  };
  const adapt = (step: Step, c: Catalog): Step =>
    adaptWorkout(workout([step]), choice('I'), c).blocks[0]!.steps[0]!;

  // ripetizioni, ritmo dell'originale, secondi attesi
  it.each([
    [10, 3, 30],
    [9, 2.5, 25], // 22,5 → 25
    [25, 2.3, 60], // 57,5 s anche se 25 × 2,3 in virgola mobile è inferiore
    [7, 3, 20], // 21 → 20
    [23, 1, 25], // 23 → 25
    [2, 2, 10], // minimo 10
    [1, 0.5, 10],
    [200, 10, 600], // limite
  ])('REQ-LEV-01: %i ripetizioni a %f s → %i s', (n, spr, seconds) => {
    const c = pair(spr, { measure: 'time', secondsPerRep: 9 });
    expect(adapt(reps('x0', n), c)).toEqual(time('x1', seconds));
  });

  // secondi, ritmo della variante, ripetizioni per ciclo, ripetizioni attese
  it.each([
    [30, 3, 1, 10],
    [25, 2.5, 2, 10],
    [30, 4, 1, 8], // 7,5 → 8
    [29, 4, 1, 7], // 7,25 → 7
    [5, 10, 1, 1], // 0,5 → 1
    [5, 10, 2, 2], // minimo 2
    [30, 6, 2, 6], // 5 → pari, per eccesso
    [22, 5, 2, 4], // 4,4 → 4
    [600, 0.5, 1, 200], // limite
    [600, 0.5, 2, 200],
  ] as const)('REQ-LEV-01: %i s a %f s, %i per ciclo → %i', (s, spr, repsPerCycle, n) => {
    const animation = { ...ex('z', 'principiante').animation, repsPerCycle };
    const c = pair(9, { measure: 'reps', secondsPerRep: spr, animation });
    expect(adapt(time('x0', s), c)).toEqual(reps('x1', n));
  });

  it('REQ-LEV-01: un passo a tempo che resta a tempo non cambia', () => {
    for (const measure of ['time', undefined] as const) {
      const c = pair(2, { secondsPerRep: 8, ...(measure ? { measure } : {}) });
      expect(adapt(time('x0', 33), c)).toEqual(time('x1', 33));
    }
  });

  // ripetizioni, ritmo di partenza, ritmo della variante, per ciclo, ripetizioni attese
  it.each([
    [10, 2.5, 8, 1, 3], // 3,125
    [12, 2.5, 7, 1, 4], // 4,3
    [4, 7, 2.5, 1, 11], // 11,2
    [10, 2.5, 4, 1, 6], // 6,25
    [14, 3, 2, 2, 22], // 21 → pari, per eccesso
    [8, 2.5, 2.5, 1, 8],
    [25, 2.3, 5, 1, 12], // 11,5 → 12 anche se 25 × 2,3 in virgola mobile è inferiore
    [1, 0.5, 10, 1, 1], // minimo un ciclo
    [1, 0.5, 10, 2, 2],
    [200, 10, 0.5, 1, 200], // limite
    [200, 10, 0.5, 2, 200],
  ] as const)(
    'REQ-LEV-02 / REQ-LEV-01: %i ripetizioni a %f s → variante a %f s, %i per ciclo → %i',
    (n, from, spr, repsPerCycle, expected) => {
      const animation = { ...ex('z', 'principiante').animation, repsPerCycle };
      for (const measure of ['reps', undefined] as const) {
        const c = pair(from, { secondsPerRep: spr, animation, ...(measure ? { measure } : {}) });
        expect(adapt(reps('x0', n), c)).toEqual(reps('x1', expected));
      }
    },
  );

  it('REQ-LEV-01: senza cambio di variante il passo resta com’è, anche fuori misura', () => {
    const c = toCatalog([ex('a', 'principiante', { measure: 'time' })]);
    expect(adaptWorkout(workout([reps('a', 7)]), choice('P'), c).blocks[0]!.steps).toEqual([
      reps('a', 7),
    ]);
  });
});

describe('REQ-LEV-01, REQ-LEV-02: proprietà', () => {
  /** Scale di 4, 3 e 1 elementi, con misure diverse e un tappetino. */
  const list = [
    ...scale('x', 'PIIA'),
    ...scale('y', 'IAA'),
    ...scale('z', 'P'),
    ...scale('k', 'PPA'),
  ].map((e, i) => ({
    ...e,
    animation: {
      ...e.animation,
      repsPerCycle: i % 4 === 0 ? (2 as const) : (1 as const),
    },
    ...(i % 3 === 0 ? { measure: 'time' as const } : {}),
    ...(i % 3 === 1 ? { measure: 'reps' as const } : {}),
    ...(i === 3 ? { equipment: 'tappetino' as const } : {}),
  }));
  const c = toCatalog(list);
  const id = fc.constantFrom(...list.map((e) => e.id));
  const step = fc.oneof(
    fc.record({ id, n: fc.integer(LIMITS.reps) }).map((s) => reps(s.id, s.n)),
    fc.record({ id, n: fc.integer(LIMITS.seconds) }).map((s) => time(s.id, s.n)),
  );
  const anyWorkout = fc
    .array(fc.array(step, { minLength: 1, maxLength: 7 }), { minLength: 1, maxLength: 3 })
    .map((blocks) => {
      const w = workout(...blocks);
      return { ...w, equipment: 'tappetino' as const };
    });
  const anyChoice = fc.record({
    level: fc.constantFrom(...Object.values(LEVEL)),
    chosen: fc.array(id, { maxLength: 4 }).map((a) => a.reduce<string[]>(add, [])),
  });
  function add(chosen: string[], next: string): string[] {
    return choose(chosen, next, c);
  }

  it('REQ-LEV-01: niente doppioni nuovi, originale intatto, ripetibile, valido', () => {
    fc.assert(
      fc.property(anyWorkout, anyChoice, (w, ch) => {
        const copy = structuredClone(w);
        deepFreeze(w);
        const got = adaptWorkout(w, ch, c);
        expect(w).toEqual(copy);
        expect(adaptWorkout(w, ch, c)).toEqual(got);
        expect(adaptWorkout(got, ch, c)).toEqual(got);
        expect(validateWorkout(got, c)).toEqual([]);
        got.blocks.forEach((block, b) => {
          const before = w.blocks[b]!.steps.map((s) => s.exerciseId);
          const after = block.steps.map((s) => s.exerciseId);
          // Due passi diventano uguali solo se lo erano già, e viceversa.
          after.forEach((a, i) =>
            after.forEach((other, j) => expect(a === other).toBe(before[i] === before[j])),
          );
          after.forEach((a, i) => expect(scaleOf(before[i]!, c)).toContain(a));
        });
      }),
      { numRuns: 1000, seed: 908 },
    );
  });
});

describe('REQ-LEV-01: esercizi che restano quelli scritti (D-095)', () => {
  const kept = (...blocks: Step[][]): Workout => ({ ...workout(...blocks), keepsExercises: true });

  it.each(['P', 'I', 'A'] as const)('REQ-LEV-01: al livello %s il passo non cambia', (level) => {
    const w = deepFreeze(kept([reps('x0', 7), time('x1', 33), reps('x2', 9)]));
    expect(adaptWorkout(w, choice(level), only('PIA'))).toEqual(w);
  });

  it('REQ-LEV-02: la scelta a mano vale, solo nella sua scala', () => {
    const c = toCatalog([...scale('x', 'PIA'), ...scale('y', 'PIA')]);
    const w = kept([reps('x0'), reps('y1')], [reps('x1')]);
    const got = adaptWorkout(w, choice('A', 'x2'), c);
    expect([ids(got), ids(got, 1)]).toEqual([['x2', 'y1'], ['x2']]);
    expect(got.keepsExercises).toBe(true);
  });

  it('REQ-LEV-02: con due scelte nella stessa scala vale l’ultima', () => {
    const got = adaptWorkout(kept([reps('x0')]), choice('P', 'x2', 'x1'), only('PIA'));
    expect(ids(got)).toEqual(['x1']);
  });

  // La scelta è già in un altro passo, prima o dopo: il passo resta com'era, non ne prende un altro.
  it.each([
    [['x0', 'x1'], 'x1'],
    [['x1', 'x0'], 'x1'],
    [['x0', 'x2'], 'x1'],
  ])('REQ-LEV-02: %j con scelta %s non crea doppioni', (before, pick) => {
    const got = adaptWorkout(kept(before.map((id) => reps(id))), choice('A', pick), only('PIA'));
    const expected = before.includes(pick) ? before : [pick, before[1]!];
    expect(ids(got)).toEqual(expected);
  });
});
