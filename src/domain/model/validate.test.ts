import * as fc from 'fast-check';
import { DEFAULTS, LIMITS } from './limits';
import type { Catalog, Exercise, Pose, Workout } from './types';
import { validateCatalog, validateExercise, validateWorkout } from './validate';

const pose = (label: string, y = 0): Pose => ({
  label,
  hip: [0, 50 + y],
  torso: 90,
  head: 90,
  armN: { ik: [10, 0], bend: 1 },
  armF: { fk: [-90, -90] },
  legN: { ik: [0, 0], bend: -1, arc: 5 },
  legF: { fk: [-90, -90] },
  footN: 0,
  footF: 0,
});

const ex = (id: string, extra: Partial<Exercise> = {}): Exercise => ({
  id,
  name: id,
  spokenName: id,
  description: 'Descrizione',
  muscles: ['Quadricipiti'],
  instructions: ['Fai così'],
  commonErrors: ['Non fare così'],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep: 2,
  animation: {
    poses: { su: pose('Su'), giu: pose('Giù', -20) },
    cycle: [
      { pose: 'su', hold: 0.1 },
      { pose: 'giu', hold: 0 },
    ],
    repsPerCycle: 1,
    mat: false,
    focus: ['thigh'],
  },
  ...extra,
});

const catalog: Catalog = { squat: ex('squat'), plank: ex('plank', { equipment: 'tappetino' }) };

const workout = (extra: Partial<Workout> = {}): Workout => ({
  id: 'w1',
  name: 'Prova',
  description: 'Un workout',
  categories: ['core'],
  level: 'principiante',
  equipment: 'tappetino',
  countdownSec: DEFAULTS.countdownSec,
  transitionSec: DEFAULTS.transitionSec,
  blocks: [
    {
      rounds: 2,
      steps: [
        { kind: 'reps', exerciseId: 'squat', reps: 10 },
        { kind: 'time', exerciseId: 'plank', seconds: 30 },
      ],
      restBetweenStepsSec: DEFAULTS.restBetweenStepsSec,
      restBetweenRoundsSec: DEFAULTS.restBetweenRoundsSec,
    },
  ],
  ...extra,
});

const has = (msgs: string[], text: string) => msgs.some((m) => m.includes(text));

describe('REQ-WK-04: valori predefiniti e limiti', () => {
  it('REQ-WK-04: DEFAULTS e LIMITS corrispondono alla tabella', () => {
    expect(DEFAULTS).toEqual({
      countdownSec: 10,
      transitionSec: 5,
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 30,
    });
    expect(LIMITS).toEqual({
      countdownSec: { min: 0, max: 10 },
      transitionSec: { min: 3, max: 15 },
      restBetweenStepsSec: { min: 0, max: 300 },
      restBetweenRoundsSec: { min: 0, max: 600 },
      rounds: { min: 1, max: 20 },
      reps: { min: 1, max: 200 },
      seconds: { min: 5, max: 600 },
      secondsPerRep: { min: 0.5, max: 10 },
    });
  });

  it('REQ-WK-04: i valori estremi inclusi sono validi', () => {
    const w = workout({
      countdownSec: 0,
      transitionSec: 15,
      blocks: [
        {
          rounds: 20,
          steps: [{ kind: 'reps', exerciseId: 'squat', reps: 200 }],
          restBetweenStepsSec: 300,
          restBetweenRoundsSec: 600,
        },
      ],
    });
    expect(validateWorkout(w, catalog)).toEqual([]);
  });

  it.each([
    ['countdownSec', { countdownSec: 11 }],
    ['countdownSec', { countdownSec: -1 }],
    ['transitionSec', { transitionSec: 2 }],
    ['transitionSec', { transitionSec: 16 }],
    ['countdownSec', { countdownSec: 1.5 }],
    ['transitionSec', { transitionSec: Number.NaN }],
  ])('REQ-WK-04: %s fuori limite o non intero è rifiutato (%j)', (field, extra) => {
    const msgs = validateWorkout(workout(extra), catalog);
    expect(has(msgs, `workout "w1": ${field}`)).toBe(true);
  });

  it.each([
    ['rounds', { rounds: 0 }],
    ['rounds', { rounds: 21 }],
    ['rounds', { rounds: 1.5 }],
    ['restBetweenStepsSec', { restBetweenStepsSec: 301 }],
    ['restBetweenStepsSec', { restBetweenStepsSec: -1 }],
    ['restBetweenRoundsSec', { restBetweenRoundsSec: 601 }],
  ])('REQ-WK-04: blocco con %s non valido è rifiutato (%j)', (field, extra) => {
    const w = workout();
    w.blocks = [{ ...w.blocks[0]!, ...extra }];
    const msgs = validateWorkout(w, catalog);
    expect(has(msgs, `blocco 1: ${field}`)).toBe(true);
  });

  it.each([
    [{ kind: 'reps', exerciseId: 'squat', reps: 0 }, 'reps'],
    [{ kind: 'reps', exerciseId: 'squat', reps: 201 }, 'reps'],
    [{ kind: 'reps', exerciseId: 'squat', reps: 2.5 }, 'reps'],
    [{ kind: 'time', exerciseId: 'squat', seconds: 4 }, 'seconds'],
    [{ kind: 'time', exerciseId: 'squat', seconds: 601 }, 'seconds'],
  ] as const)('REQ-WK-04: passo %j fuori limite è rifiutato', (step, field) => {
    const w = workout();
    w.blocks = [{ ...w.blocks[0]!, steps: [{ ...step }] }];
    expect(has(validateWorkout(w, catalog), `passo 1: ${field}`)).toBe(true);
  });

  it('REQ-WK-04: kind di passo sconosciuto è rifiutato', () => {
    const w = workout();
    w.blocks = [
      {
        ...w.blocks[0]!,
        steps: [
          { kind: 'boh', exerciseId: 'squat' } as unknown as Workout['blocks'][0]['steps'][0],
        ],
      },
    ];
    expect(has(validateWorkout(w, catalog), 'kind non valido')).toBe(true);
  });
});

describe('REQ-WK-01/02/03/06: validazione del workout', () => {
  it('REQ-WK-03: workout con passi a ripetizioni e a tempo insieme è valido', () => {
    expect(validateWorkout(workout(), catalog)).toEqual([]);
  });

  it('REQ-WK-06: workout a intervalli (lavoro/riposo) con i parametri di REQ-WK-04 è valido', () => {
    const w = workout({
      blocks: [
        {
          rounds: 8,
          steps: [{ kind: 'time', exerciseId: 'squat', seconds: 40 }],
          restBetweenStepsSec: 20,
          restBetweenRoundsSec: 20,
        },
      ],
    });
    expect(validateWorkout(w, catalog)).toEqual([]);
  });

  it('REQ-WK-01: workout senza blocchi è rifiutato', () => {
    const msgs = validateWorkout(workout({ blocks: [] }), catalog);
    expect(msgs).toEqual(['workout "w1": serve almeno un blocco']);
  });

  it('REQ-WK-01: blocchi non array è rifiutato senza eccezioni', () => {
    const w = workout({ blocks: undefined as unknown as Workout['blocks'] });
    expect(has(validateWorkout(w, catalog), 'almeno un blocco')).toBe(true);
  });

  it('REQ-WK-02: blocco senza passi è rifiutato', () => {
    const w = workout();
    w.blocks = [{ ...w.blocks[0]!, steps: [] }];
    expect(has(validateWorkout(w, catalog), 'blocco 1: serve almeno un passo')).toBe(true);
  });

  it('REQ-WK-01: id, nome e descrizione vuoti sono rifiutati', () => {
    const msgs = validateWorkout(workout({ id: '', name: ' ', description: '' }), catalog);
    expect(has(msgs, 'workout: id vuoto')).toBe(true);
    expect(has(msgs, 'name vuoto')).toBe(true);
    expect(has(msgs, 'description vuoto')).toBe(true);
  });

  it('REQ-WK-01: nessuna categoria è rifiutata', () => {
    expect(has(validateWorkout(workout({ categories: [] }), catalog), 'almeno una categoria')).toBe(
      true,
    );
  });

  it('REQ-WK-01: categorie duplicate sono rifiutate', () => {
    const w = workout({ categories: ['core', 'core'] });
    expect(has(validateWorkout(w, catalog), 'categorie duplicate')).toBe(true);
  });

  it('REQ-WK-01: categoria, livello e attrezzatura sconosciuti sono rifiutati', () => {
    const w = workout({
      categories: ['boh' as never],
      level: 'x' as never,
      equipment: 'y' as never,
    });
    const msgs = validateWorkout(w, catalog);
    expect(has(msgs, 'categoria non valida')).toBe(true);
    expect(has(msgs, 'level non valido')).toBe(true);
    expect(has(msgs, 'equipment non valido')).toBe(true);
  });

  it('REQ-WK-01: esercizio assente dal catalogo è rifiutato con blocco e passo nel messaggio', () => {
    const w = workout();
    w.blocks = [
      workout().blocks[0]!,
      {
        ...workout().blocks[0]!,
        steps: [
          { kind: 'reps', exerciseId: 'squat', reps: 5 },
          { kind: 'reps', exerciseId: 'squat', reps: 5 },
          { kind: 'reps', exerciseId: 'xyz', reps: 5 },
        ],
      },
    ];
    expect(validateWorkout(w, catalog)).toContain(
      'workout "w1", blocco 2, passo 3: esercizio "xyz" non presente nel catalogo',
    );
  });

  it('REQ-WK-01: id come "constructor" non è preso per un esercizio del catalogo', () => {
    const w = workout();
    w.blocks = [{ ...w.blocks[0]!, steps: [{ kind: 'reps', exerciseId: 'constructor', reps: 5 }] }];
    expect(has(validateWorkout(w, catalog), 'non presente nel catalogo')).toBe(true);
  });

  it('REQ-WK-01: esercizio col tappetino in workout senza tappetino è rifiutato', () => {
    const msgs = validateWorkout(workout({ equipment: 'nessuna' }), catalog);
    expect(has(msgs, 'richiede il tappetino')).toBe(true);
  });

  it('REQ-WK-01: workout col tappetino con soli esercizi senza attrezzatura è valido', () => {
    const w = workout({ equipment: 'tappetino' });
    w.blocks = [{ ...w.blocks[0]!, steps: [{ kind: 'reps', exerciseId: 'squat', reps: 5 }] }];
    expect(validateWorkout(w, catalog)).toEqual([]);
  });
});

describe("REQ-EX-01: validazione dell'esercizio", () => {
  it('REQ-EX-01: esercizio valido passa', () => {
    expect(validateExercise(ex('squat'))).toEqual([]);
  });

  it('REQ-EX-05: esercizio con spokenName diverso da name passa', () => {
    expect(validateExercise(ex('scuot', { name: 'Shoot', spokenName: 'Scuòt' }))).toEqual([]);
  });

  it.each(['name', 'spokenName', 'description'] as const)(
    'REQ-EX-01: %s vuoto è rifiutato',
    (field) => {
      const msgs = validateExercise(ex('squat', { [field]: '  ' }));
      expect(has(msgs, `esercizio "squat": ${field} vuoto`)).toBe(true);
    },
  );

  it('REQ-EX-01: id vuoto è rifiutato', () => {
    expect(has(validateExercise(ex('')), 'id vuoto')).toBe(true);
  });

  it.each(['muscles', 'instructions', 'commonErrors'] as const)(
    'REQ-EX-01: lista %s vuota è rifiutata',
    (field) => {
      expect(has(validateExercise(ex('squat', { [field]: [] })), `${field} deve contenere`)).toBe(
        true,
      );
    },
  );

  it('REQ-EX-01: lista con voce vuota è rifiutata', () => {
    expect(
      has(validateExercise(ex('squat', { muscles: ['ok', ''] })), 'muscles contiene voci vuote'),
    ).toBe(true);
  });

  it('REQ-EX-01: livello e attrezzatura non validi sono rifiutati', () => {
    const msgs = validateExercise(ex('squat', { level: 'x' as never, equipment: 'y' as never }));
    expect(has(msgs, 'level non valido')).toBe(true);
    expect(has(msgs, 'equipment non valido')).toBe(true);
  });

  it.each([0.4, 10.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'REQ-WK-04: secondsPerRep %s è rifiutato',
    (v) => {
      expect(has(validateExercise(ex('squat', { secondsPerRep: v })), 'secondsPerRep')).toBe(true);
    },
  );

  it.each([0.5, 1.5, 10])('REQ-WK-04: secondsPerRep decimale %s è accettato', (v) => {
    expect(validateExercise(ex('squat', { secondsPerRep: v }))).toEqual([]);
  });

  it("REQ-EX-01: easierId e harderId uguali all'id sono rifiutati", () => {
    const msgs = validateExercise(ex('squat', { easierId: 'squat', harderId: 'squat' }));
    expect(has(msgs, 'easierId non può coincidere')).toBe(true);
    expect(has(msgs, 'harderId non può coincidere')).toBe(true);
  });

  it("REQ-EX-01: easierId e harderId diversi dall'id sono accettati", () => {
    expect(validateExercise(ex('squat', { easierId: 'a', harderId: 'b' }))).toEqual([]);
  });
});

describe('REQ-ANI-01: validazione dei dati di animazione', () => {
  const withAnim = (patch: Partial<Exercise['animation']>): Exercise => {
    const e = ex('squat');
    return { ...e, animation: { ...e.animation, ...patch } };
  };

  it('REQ-ANI-01: animazione con una sola posa è rifiutata', () => {
    const msgs = validateExercise(withAnim({ poses: { su: pose('Su') } }));
    expect(has(msgs, 'servono almeno 2 pose')).toBe(true);
  });

  it('REQ-ANI-01: ciclo con un solo passo è rifiutato', () => {
    const msgs = validateExercise(withAnim({ cycle: [{ pose: 'su', hold: 0 }] }));
    expect(has(msgs, 'almeno 2 passi')).toBe(true);
  });

  it('REQ-ANI-01: passo del ciclo con posa inesistente è rifiutato', () => {
    const msgs = validateExercise(
      withAnim({
        cycle: [
          { pose: 'su', hold: 0 },
          { pose: 'toString', hold: 0 },
        ],
      }),
    );
    expect(has(msgs, 'ciclo passo 2: posa "toString" inesistente')).toBe(true);
  });

  it.each([-0.1, 1, 2, Number.NaN])('REQ-ANI-01: hold %s fuori da [0, 1) è rifiutato', (hold) => {
    const msgs = validateExercise(
      withAnim({
        cycle: [
          { pose: 'su', hold },
          { pose: 'giu', hold: 0 },
        ],
      }),
    );
    expect(has(msgs, 'hold deve essere')).toBe(true);
  });

  it('REQ-ANI-01: hold 0 e 0.99 sono accettati', () => {
    const msgs = validateExercise(
      withAnim({
        cycle: [
          { pose: 'su', hold: 0 },
          { pose: 'giu', hold: 0.99 },
        ],
      }),
    );
    expect(msgs).toEqual([]);
  });

  it('REQ-ANI-01: un arto che mescola ik e fk tra le pose è rifiutato', () => {
    const mixed: Pose = { ...pose('Giù'), armN: { fk: [0, 0] } };
    const msgs = validateExercise(withAnim({ poses: { su: pose('Su'), giu: mixed } }));
    expect(has(msgs, 'armN mescola ik e fk')).toBe(true);
  });

  it('REQ-ANI-01: bend diverso da 1 e -1 è rifiutato', () => {
    const bad: Pose = { ...pose('Giù'), armN: { ik: [0, 0], bend: 2 as never } };
    expect(
      has(validateExercise(withAnim({ poses: { su: pose('Su'), giu: bad } })), 'bend deve essere'),
    ).toBe(true);
  });

  it('REQ-ANI-01: numeri non finiti sono rifiutati', () => {
    const bad: Pose = {
      ...pose('Giù'),
      hip: [Number.NaN, 0],
      torso: Number.POSITIVE_INFINITY,
      armN: { ik: [Number.NaN, 0], bend: 1, arc: Number.NaN },
      armF: { fk: [0, Number.NaN] },
    };
    const msgs = validateExercise(withAnim({ poses: { su: pose('Su'), giu: bad } }));
    expect(has(msgs, 'hip non valido')).toBe(true);
    expect(has(msgs, 'torso non è un numero finito')).toBe(true);
    expect(has(msgs, 'armN.ik non valido')).toBe(true);
    expect(has(msgs, 'armN.arc non è un numero finito')).toBe(true);
    expect(has(msgs, 'armF.fk non valido')).toBe(true);
  });

  it('REQ-ANI-01: arto mancante, label vuoto e posa non valida sono rifiutati', () => {
    const bad = { ...pose(''), legN: undefined } as unknown as Pose;
    const msgs = validateExercise(
      withAnim({ poses: { su: pose('Su'), giu: bad, nulla: null as unknown as Pose } }),
    );
    expect(has(msgs, 'label vuoto')).toBe(true);
    expect(has(msgs, 'legN mancante')).toBe(true);
    expect(has(msgs, 'posa non valida')).toBe(true);
  });

  it('REQ-ANI-01: repsPerCycle, mat e focus non validi sono rifiutati', () => {
    const msgs = validateExercise(
      withAnim({ repsPerCycle: 3 as never, mat: 'si' as never, focus: 'x' as never }),
    );
    expect(has(msgs, 'repsPerCycle')).toBe(true);
    expect(has(msgs, 'mat deve essere')).toBe(true);
    expect(has(msgs, 'focus deve essere')).toBe(true);
  });

  it('REQ-ANI-01: animazione mancante è rifiutata senza eccezioni', () => {
    const e = { ...ex('squat'), animation: undefined } as unknown as Exercise;
    expect(has(validateExercise(e), 'animazione: mancante')).toBe(true);
  });

  it('REQ-ANI-01: poses e cycle assenti sono rifiutati senza eccezioni', () => {
    const e = ex('squat');
    const broken = {
      ...e,
      animation: { ...e.animation, poses: undefined, cycle: undefined },
    } as unknown as Exercise;
    const msgs = validateExercise(broken);
    expect(has(msgs, 'almeno 2 pose')).toBe(true);
    expect(has(msgs, 'almeno 2 passi')).toBe(true);
  });
});

describe('REQ-ANI-01: campi facoltativi del movimento', () => {
  const errors = (p: Record<string, unknown>, step: Record<string, unknown> = {}): string[] => {
    const base = ex('squat');
    return validateExercise({
      ...base,
      animation: {
        ...base.animation,
        poses: { su: { ...pose('Su'), ...p }, giu: pose('Giù', -20) },
        cycle: [
          { pose: 'su', hold: 0.1, ...step },
          { pose: 'giu', hold: 0 },
        ],
      },
    });
  };
  const armN = (arcX: unknown) => ({ armN: { ik: [10, 0], bend: 1, arcX } });

  it('REQ-ANI-01: valori validi e campi assenti sono accettati', () => {
    expect(errors({})).toEqual([]);
    expect(errors({ ...armN(0), spine: -9 }, { ease: 'in' })).toEqual([]);
    expect(errors(armN(40), { ease: 'out', moves: { armN: [0, 1], legF: [0.2, 0.3] } })).toEqual(
      [],
    );
  });

  it.each([-1, Number.NaN, '3'])('REQ-ANI-01: arcX %o è rifiutato', (v) => {
    expect(has(errors(armN(v)), 'armN.arcX deve essere un numero ≥ 0')).toBe(true);
  });

  it('REQ-ANI-01: spine non finito è rifiutato', () => {
    expect(has(errors({ spine: Number.NaN }), 'spine non è un numero finito')).toBe(true);
  });

  it('REQ-ANI-01: ease sconosciuto è rifiutato', () => {
    expect(has(errors({}, { ease: 'linear' }), 'ease deve essere "in" oppure "out"')).toBe(true);
  });

  it.each([
    [null, 'moves non valido'],
    [{ tail: [0, 1] }, 'moves.tail non è un arto'],
    [{ armN: [0] }, 'moves.armN deve essere [inizio, fine]'],
    [{ armN: [-0.1, 1] }, 'moves.armN deve essere'],
    [{ armN: [0, 1.1] }, 'moves.armN deve essere'],
    [{ armN: [0.5, 0.5] }, 'moves.armN deve essere'],
    [{ armN: [0.6, 0.4] }, 'moves.armN deve essere'],
    [{ armN: ['0', '1'] }, 'moves.armN deve essere'],
  ])('REQ-ANI-01: moves %o è rifiutato', (moves, message) => {
    expect(has(errors({}, { moves }), message)).toBe(true);
  });
});

describe('REQ-EX-01: validazione del catalogo', () => {
  it('REQ-EX-01: catalogo valido passa', () => {
    const c: Catalog = { a: ex('a', { harderId: 'b' }), b: ex('b', { easierId: 'a' }) };
    expect(validateCatalog(c)).toEqual([]);
  });

  it("REQ-EX-01: chiave diversa dall'id è rifiutata", () => {
    expect(has(validateCatalog({ x: ex('a') }), 'chiave "x" non coincide')).toBe(true);
  });

  it('REQ-EX-01: easierId/harderId assenti dal catalogo sono rifiutati', () => {
    const msgs = validateCatalog({ a: ex('a', { easierId: 'zz', harderId: 'yy' }) });
    expect(has(msgs, 'easierId "zz" non presente nel catalogo')).toBe(true);
    expect(has(msgs, 'harderId "yy" non presente nel catalogo')).toBe(true);
  });

  it('REQ-EX-05: spokenName vuoto nel catalogo è rifiutato', () => {
    expect(has(validateCatalog({ a: ex('a', { spokenName: '' }) }), 'spokenName vuoto')).toBe(true);
  });

  it('REQ-EX-01: gli errori dei singoli esercizi sono riportati dal catalogo', () => {
    expect(has(validateCatalog({ a: ex('a', { muscles: [] }) }), 'muscles')).toBe(true);
  });
});

describe('REQ-LEV-02: scale del catalogo', () => {
  const scale = (levels: Exercise['level'][]): Catalog =>
    Object.fromEntries(
      levels.map((level, i) => {
        const id = `x${i}`;
        const links = {
          ...(i > 0 ? { easierId: `x${i - 1}` } : {}),
          ...(i < levels.length - 1 ? { harderId: `x${i + 1}` } : {}),
        };
        return [id, ex(id, { level, ...links })];
      }),
    );

  it('REQ-LEV-02: una scala reciproca con livelli pari o crescenti è valida', () => {
    const c = scale(['principiante', 'principiante', 'intermedio', 'avanzato']);
    expect(validateCatalog(c)).toEqual([]);
  });

  it('REQ-LEV-02: il ritorno verso un altro esercizio è rifiutato', () => {
    const msgs = validateCatalog({
      a: ex('a', { harderId: 'b' }),
      b: ex('b', { easierId: 'c' }),
      c: ex('c', { harderId: 'b' }),
    });
    expect(msgs).toEqual(['esercizio "a": harderId "b" non è ricambiato da easierId']);
  });

  it('REQ-LEV-02: harderId o easierId non ricambiati sono rifiutati', () => {
    expect(validateCatalog({ a: ex('a', { harderId: 'b' }), b: ex('b') })).toEqual([
      'esercizio "a": harderId "b" non è ricambiato da easierId',
    ]);
    expect(validateCatalog({ a: ex('a'), b: ex('b', { easierId: 'a' }) })).toEqual([
      'esercizio "b": easierId "a" non è ricambiato da harderId',
    ]);
  });

  it('REQ-LEV-02: il livello non può scendere lungo la scala', () => {
    expect(validateCatalog(scale(['intermedio', 'principiante']))).toEqual([
      'esercizio "x0": il livello scende passando a "x1"',
    ]);
    expect(validateCatalog(scale(['principiante', 'avanzato', 'intermedio']))).toEqual([
      'esercizio "x1": il livello scende passando a "x2"',
    ]);
  });

  it('REQ-LEV-02: un ciclo è segnalato una volta sola, anche con legami reciproci', () => {
    const c: Catalog = {
      a: ex('a', { harderId: 'b', easierId: 'c' }),
      b: ex('b', { harderId: 'c', easierId: 'a' }),
      c: ex('c', { harderId: 'a', easierId: 'b' }),
    };
    expect(validateCatalog(c)).toEqual(['esercizio "a": la scala forma un ciclo']);
  });

  it('REQ-LEV-02: un ramo che entra in un ciclo non blocca il validatore', () => {
    const c: Catalog = {
      t: ex('t', { harderId: 'a' }),
      a: ex('a', { harderId: 'b', easierId: 'b' }),
      b: ex('b', { harderId: 'a', easierId: 'a' }),
    };
    expect(validateCatalog(c).filter((m) => m.includes('ciclo'))).toEqual([
      'esercizio "a": la scala forma un ciclo',
    ]);
  });

  it.each([null, 5])('REQ-LEV-02: un legame verso la voce %s dà un solo errore', (bad) => {
    const c = { a: ex('a', { harderId: 'b' }), b: bad } as unknown as Catalog;
    expect(validateCatalog(c)).toEqual(['catalogo: la voce "b" non è un esercizio valido']);
  });

  it.each(['reps', 'time'] as const)('REQ-LEV-01: measure "%s" è ammessa', (measure) => {
    expect(validateExercise(ex('a', { measure }))).toEqual([]);
  });

  it('REQ-LEV-01: una measure sconosciuta è rifiutata', () => {
    expect(validateExercise(ex('a', { measure: 'metri' as never }))).toEqual([
      'esercizio "a": measure non valido (atteso "reps" o "time")',
    ]);
  });
});

describe('REQ-WK-01/EX-01: elementi null negli elenchi', () => {
  it('REQ-WK-01: blocco nullo è rifiutato senza eccezioni', () => {
    const w = workout({ blocks: [null as unknown as Workout['blocks'][0]] });
    expect(validateWorkout(w, catalog)).toContain('workout "w1", blocco 1: blocco non valido');
  });

  it('REQ-WK-02: passo nullo è rifiutato senza eccezioni', () => {
    const w = workout();
    w.blocks = [{ ...w.blocks[0]!, steps: [null as unknown as Workout['blocks'][0]['steps'][0]] }];
    expect(validateWorkout(w, catalog)).toContain(
      'workout "w1", blocco 1, passo 1: passo non valido',
    );
  });

  it('REQ-ANI-01: passo del ciclo nullo è rifiutato senza eccezioni', () => {
    const e = ex('squat');
    const broken = {
      ...e,
      animation: { ...e.animation, cycle: [e.animation.cycle[0], null, e.animation.cycle[1]] },
    } as unknown as Exercise;
    expect(validateExercise(broken)).toContain(
      'esercizio "squat", animazione, ciclo passo 2: passo non valido',
    );
  });

  it('REQ-EX-01: voce nulla nel catalogo è rifiutata senza eccezioni', () => {
    const c = { a: ex('a'), b: null } as unknown as Catalog;
    expect(validateCatalog(c)).toEqual(['catalogo: la voce "b" non è un esercizio valido']);
  });

  it('REQ-EX-01: elenchi di stringhe con null non lanciano eccezioni', () => {
    const e = ex('squat', {
      muscles: ['ok', null as unknown as string],
      instructions: [null as unknown as string],
      commonErrors: [undefined as unknown as string],
    });
    const msgs = validateExercise(e);
    expect(has(msgs, 'muscles contiene voci vuote')).toBe(true);
    expect(has(msgs, 'instructions contiene voci vuote')).toBe(true);
    expect(has(msgs, 'commonErrors contiene voci vuote')).toBe(true);
    const w = workout({ categories: [null as never] });
    expect(has(validateWorkout(w, catalog), 'categoria non valida')).toBe(true);
  });

  it('REQ-ANI-01: ciclo non array non lancia eccezioni', () => {
    const e = ex('squat');
    const broken = { ...e, animation: { ...e.animation, cycle: 'xx' } } as unknown as Exercise;
    expect(has(validateExercise(broken), 'almeno 2 passi')).toBe(true);
  });
});

describe('REQ-WK-01/EX-01: robustezza su qualunque dato JSON', () => {
  const evil = () => JSON.parse('{"toString":1}') as never;

  it('REQ-WK-01: radice nulla per le tre funzioni dà un solo messaggio', () => {
    expect(validateWorkout(null as never, catalog)).toEqual(['workout: dati non validi']);
    expect(validateExercise(null as never)).toEqual(['esercizio: dati non validi']);
    expect(validateCatalog(null as never)).toEqual(['catalogo: dati non validi']);
  });

  it('REQ-WK-01: catalogo nullo in validateWorkout: ogni esercizio è assente', () => {
    const msgs = validateWorkout(workout(), null as never);
    expect(has(msgs, 'esercizio "squat" non presente nel catalogo')).toBe(true);
  });

  it('REQ-WK-01: id con toString proprio non lancia eccezioni', () => {
    const w = workout({ id: evil(), blocks: [] });
    expect(validateWorkout(w, catalog)).toContain(
      'workout "{"toString":1}": serve almeno un blocco',
    );
    const e = ex('a', { id: evil(), muscles: [] });
    expect(has(validateExercise(e), 'esercizio "{"toString":1}": muscles')).toBe(true);
  });

  it('REQ-WK-01: exerciseId con toString proprio è assente dal catalogo', () => {
    const w = workout();
    w.blocks = [{ ...w.blocks[0]!, steps: [{ kind: 'reps', exerciseId: evil(), reps: 5 }] }];
    expect(has(validateWorkout(w, catalog), 'non presente nel catalogo')).toBe(true);
  });

  it('REQ-ANI-01: pose e hold con toString proprio non lanciano eccezioni', () => {
    const e = ex('squat');
    const broken = {
      ...e,
      animation: { ...e.animation, cycle: [{ pose: evil(), hold: evil() }, e.animation.cycle[1]] },
    } as unknown as Exercise;
    const msgs = validateExercise(broken);
    expect(has(msgs, 'inesistente')).toBe(true);
    expect(has(msgs, 'hold deve essere')).toBe(true);
  });

  it('REQ-WK-02: blocco [] è non valido', () => {
    const w = workout({ blocks: [[] as never] });
    expect(validateWorkout(w, catalog)).toContain('workout "w1", blocco 1: blocco non valido');
  });

  it('REQ-ANI-01: focus con null è rifiutato', () => {
    const e = ex('squat');
    const broken = { ...e, animation: { ...e.animation, focus: [null] } } as unknown as Exercise;
    expect(has(validateExercise(broken), 'focus contiene voci vuote')).toBe(true);
  });

  it('REQ-EX-01: easierId e harderId con toString proprio non lanciano eccezioni', () => {
    const c = {
      a: ex('a', { easierId: evil(), harderId: evil() }),
      b: ex('b', { easierId: 'zz' }),
    } as Catalog;
    const msgs = validateCatalog(c);
    expect(has(msgs, 'easierId "{"toString":1}" non presente nel catalogo')).toBe(true);
    expect(has(msgs, 'harderId "{"toString":1}" non presente nel catalogo')).toBe(true);
    expect(has(validateExercise(ex('a', { easierId: evil() })), 'easierId')).toBe(false);
  });

  // Fuzz deterministico: valori JSON arbitrari (anche con chiavi toString/valueOf proprie)
  // sostituiti in un punto casuale di un dato valido. Seme e numero di casi fissi.
  const KEYS = ['toString', 'valueOf', 'id', 'pose', 'exerciseId', 'hold', 'kind'];
  const jsonArb: fc.Arbitrary<unknown> = fc.oneof(
    fc.jsonValue(),
    fc.dictionary(fc.constantFrom(...KEYS), fc.jsonValue()),
    fc.dictionary(
      fc.constantFrom(...KEYS),
      fc.dictionary(fc.constantFrom(...KEYS), fc.jsonValue()),
    ),
  );
  const pick = (base: unknown, repl: unknown, path: number[]): unknown => {
    if (path.length === 0 || typeof base !== 'object' || base === null) return repl;
    const keys = Object.keys(base);
    if (keys.length === 0) return repl;
    const key = keys[path[0]! % keys.length]!;
    const copy: Record<string, unknown> | unknown[] = Array.isArray(base) ? [...base] : { ...base };
    (copy as Record<string, unknown>)[key] = pick(
      (base as Record<string, unknown>)[key],
      repl,
      path.slice(1),
    );
    return copy;
  };
  const sub = fc.record({ repl: jsonArb, path: fc.array(fc.nat(50), { maxLength: 6 }) });
  const run = async (arb: fc.Arbitrary<unknown>, fn: (v: never) => string[]) =>
    await fc.assert(
      fc.property(arb, (v) => {
        const r = fn(v as never);
        return Array.isArray(r) && r.every((m) => typeof m === 'string');
      }),
      { seed: 20261221, numRuns: 3000 },
    );
  const mutated = (base: unknown) => sub.map(({ repl, path }) => pick(base, repl, path));
  const fuzzCatalog: Catalog = {
    a: ex('a', { harderId: 'b' }),
    b: ex('b', { easierId: 'a', harderId: 'a' }),
  };

  it('REQ-WK-01: fuzz di validateWorkout, nessuna eccezione', { timeout: 30_000 }, async () => {
    await run(mutated(workout()), (v) => validateWorkout(v, catalog));
    await run(jsonArb, (v) => validateWorkout(v, catalog));
    await run(jsonArb, (v) => validateWorkout(workout(), v));
  });

  it('REQ-EX-01: fuzz di validateExercise, nessuna eccezione', { timeout: 30_000 }, async () => {
    await run(mutated(ex('squat', { easierId: 'a', harderId: 'b' })), (v) => validateExercise(v));
    await run(jsonArb, (v) => validateExercise(v));
  });

  it('REQ-EX-01: fuzz di validateCatalog, nessuna eccezione', { timeout: 30_000 }, async () => {
    await run(mutated(fuzzCatalog), (v) => validateCatalog(v));
    await run(jsonArb, (v) => validateCatalog(v));
  });
});
