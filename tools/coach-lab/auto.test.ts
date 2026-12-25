import { describe, expect, it } from 'vitest';
import {
  autoFraming,
  createAuto,
  createTurn,
  facing,
  missingPart,
  support,
  type AutoId,
  type Reject,
} from './auto';
import { createCounter, createTally } from './count';
import { exerciseById, FRAMING_OK, measure, type Frame, type Point } from './pose';
import {
  describe as line,
  describeReasons,
  freeTotals,
  totals,
  toText,
  viewLabel,
  type Series,
} from './results';
import * as S from './sim';

const YAWS = [0, 30, 45, 60, 90, 135, 180];
/** Statura e distanza: dalla persona bassa e vicina a quella alta e lontana. */
const PEOPLE = [
  [1.55, 2],
  [1.72, 2.8],
  [1.9, 3.5],
] as const;
const SCENES = YAWS.flatMap((yaw) =>
  PEOPLE.map(([height, distance]) => ({ yaw, height, distance })),
);

/** Fotogrammi rumorosi, con punti persi e arti scambiati. */
const film = (
  start: S.Posture,
  steps: readonly S.Step[],
  scene: S.Scene,
  fps = 15,
  floor = false,
) => S.noisy(S.play(start, steps, fps).map((p) => S.view(p, scene, floor)));

function run(id: AutoId, frames: Frame[], fps = 15) {
  const auto = createAuto(id);
  const exercise = exerciseById(id);
  const old = createCounter(exercise.rest, exercise.thresholds);
  frames.forEach((f, i) => {
    const t = (i * 1000) / fps;
    auto.push(t, f, S.SIZE);
    const m = measure(f, exercise, S.SIZE);
    old.push(t, m.angle, m.hip);
  });
  return { count: auto.count, old: old.count, rejected: auto.rejected };
}

/** Giù, pausa, su, pausa. */
const rep = (down: S.Posture, up: S.Posture, seconds = 1.2, hold = 0.3): S.Step[] => [
  [down, seconds],
  [down, hold],
  [up, seconds],
  [up, 0.3],
];
const times = (n: number, steps: S.Step[]) => Array.from({ length: n }, () => steps).flat();
/** 2 s fermi e poi 6 ripetizioni. */
const set = (down: S.Posture, up = S.STAND, seconds = 1.2, hold = 0.3): S.Step[] => [
  [up, 2],
  ...times(6, rep(down, up, seconds, hold)),
];
/** Il conteggio atteso in ogni scena, per nome, così un errore dice dove. */
const every = (
  id: AutoId,
  start: S.Posture,
  steps: S.Step[],
  expected: number,
  { scenes = SCENES, fps = [10, 20], floor = false } = {},
) => {
  const wrong = scenes.flatMap((scene) =>
    fps.flatMap((rate) => {
      const { count } = run(id, film(start, steps, scene, rate, floor), rate);
      return count === expected ? [] : [`${JSON.stringify(scene)} @${rate}: ${count}`];
    }),
  );
  expect(wrong).toEqual([]);
};

describe('squat in vista automatica', () => {
  it('LAB-90: 6 su 6 da 0 a 180 gradi, con le braccia avanti o giù', () => {
    every('squat', S.STAND, set(S.squat(1)), 6);
    every('squat', S.STAND, set(S.squat(1, 'giu')), 6);
  });

  it('LAB-91: 6 su 6 veloci, lenti e con pausa in basso', () => {
    every('squat', S.STAND, set(S.squat(1), S.STAND, 0.6, 0), 6);
    every('squat', S.STAND, set(S.squat(1), S.STAND, 3, 1.5), 6);
  });

  it('LAB-92: le mezze ripetizioni non contano', () => {
    every('squat', S.STAND, set(S.squat(0.5)), 0);
  });

  it('LAB-93: il metodo "Di lato" di spalle non conta, quello nuovo sì', () => {
    const back = run('squat', film(S.STAND, set(S.squat(1)), { yaw: 180 }));
    expect([back.count, back.old]).toEqual([6, 0]);
  });
});

describe('affondi in vista automatica', () => {
  it('LAB-94: 6 su 6 da ogni lato; le mezze no', () => {
    every('affondi', S.lunge(0), set(S.lunge(1), S.lunge(0)), 6);
    every('affondi', S.lunge(0), set(S.lunge(0.4), S.lunge(0)), 0);
  });
});

const step = (at: readonly [number, number]): S.Posture => ({ ...S.STAND, at });
const AWAY: S.Step[] = [
  [S.STAND, 2],
  ...[1, 2, 3, 4].flatMap((i): S.Step[] => [
    [{ ...step([0, i * 0.4]), feet: [[0.1, 0.1], S.STAND.feet[1]] }, 0.5],
    [step([0, i * 0.4]), 0.5],
  ]),
  [step([0, 1.6]), 3],
  [step([0, 0]), 2],
  [S.STAND, 3],
];

/** Movimenti estranei: nessuno è uno squat. */
const OTHER: [string, S.Posture, S.Step[]][] = [
  ['chinarsi', S.STAND, set(S.bend())],
  ['prendere da terra', S.STAND, set(S.PICK)],
  [
    'sedersi a lungo',
    S.STAND,
    [
      [S.STAND, 2],
      [S.CHAIR, 2],
      [S.CHAIR, 10],
      [S.STAND, 2],
      [S.STAND, 2],
    ],
  ],
  [
    'sedersi a terra',
    S.STAND,
    [
      [S.STAND, 2],
      [S.PICK, 1.5],
      [S.SIT, 1],
      [S.SIT, 3],
      [S.PICK, 1.5],
      [S.STAND, 1.5],
      [S.STAND, 2],
    ],
  ],
  [
    'sdraiarsi e alzarsi',
    S.STAND,
    [
      [S.STAND, 2],
      [S.PICK, 1.5],
      [S.SIT, 1],
      [S.supine(0, 0), 1.5],
      [S.supine(0, 0), 3],
      [S.SIT, 1.5],
      [S.PICK, 1],
      [S.STAND, 1.5],
      [S.STAND, 2],
    ],
  ],
  [
    'mettersi in appoggio',
    S.STAND,
    [
      [S.STAND, 2],
      [S.PICK, 1.5],
      [S.pushup(0), 1.5],
      ...times(3, rep(S.pushup(1), S.pushup(0))),
      [S.PICK, 1.5],
      [S.STAND, 1.5],
    ],
  ],
  ['allontanarsi e tornare', S.STAND, AWAY],
  [
    'avvicinarsi',
    S.STAND,
    [
      [S.STAND, 2],
      [step([0, -1.5]), 2],
      [step([0, -1.5]), 3],
      [S.STAND, 2],
      [S.STAND, 2],
    ],
  ],
  [
    'camminare',
    S.STAND,
    [
      [S.STAND, 2],
      [step([1.5, 0]), 2],
      [step([-1.5, 0.5]), 3],
      [S.STAND, 2],
    ],
  ],
  [
    'alzarsi da seduto',
    S.SIT,
    [
      [S.SIT, 2],
      [S.PICK, 1.5],
      [S.STAND, 1.5],
      [S.STAND, 3],
    ],
  ],
];

describe('movimenti estranei', () => {
  it.each(OTHER)('LAB-95: %s non conta, da ogni lato', (_, start, steps) => {
    every('squat', start, steps, 0);
  });

  it('LAB-96: il motivo si vede nei risultati', () => {
    const reasons = (steps: S.Step[]) => run('squat', film(S.STAND, steps, { yaw: 90 })).rejected;
    const why = (reason: Reject, steps: S.Step[]) =>
      expect([reason, reasons(steps)]).toMatchObject([reason, { [reason]: expect.any(Number) }]);
    why('mani a terra', set(S.PICK));
    why('troppo lungo', [
      [S.STAND, 2],
      [S.CHAIR, 2],
      [S.CHAIR, 10],
      [S.STAND, 2],
      [S.STAND, 1],
    ]);
    // Squat con due passi di lato nel mezzo: si torna su altrove.
    why('piedi spostati', [
      [S.STAND, 2],
      [S.squat(1), 1],
      [{ ...S.squat(1), at: [0.8, 0] }, 1],
      [step([0.8, 0]), 1],
      [step([0.8, 0]), 1],
    ]);
    why('seduto', [
      [S.STAND, 2],
      [{ ...S.SIT, hands: S.squat(1).hands }, 1],
      [S.STAND, 1],
      [S.STAND, 1],
    ]);
  });

  it('LAB-97: senza vedersi fermi in piedi non si conta; dopo un buco si riparte', () => {
    const scene = { yaw: 90 };
    // Si comincia già in basso: la prima discesa non ha un riferimento.
    expect(run('squat', film(S.squat(1), [[S.STAND, 1.2]], scene)).count).toBe(0);
    const auto = createAuto('squat');
    const frames = film(
      S.STAND,
      [
        [S.STAND, 2],
        [S.squat(1), 1],
        [S.STAND, 1],
      ],
      scene,
    );
    frames.forEach((f, i) => {
      // Due secondi senza nessuno mentre si è giù.
      auto.push((i * 1000) / 15 + (i > 45 ? 2000 : 0), f, S.SIZE);
    });
    expect(auto.count).toBe(0);
  });

  it('LAB-98: prima del via non conta, ma prende il riferimento', () => {
    const auto = createAuto('squat');
    const frames = film(S.STAND, set(S.squat(1)), { yaw: 90 });
    frames.forEach((f, i) => auto.push((i * 1000) / 15, f, S.SIZE, false));
    expect([auto.ready, auto.count]).toEqual([true, 0]);
  });
});

const LIE = S.supine(0);
/** Profilo e diagonale: a 30 gradi dalla testa o dai piedi è già inaffidabile. */
const SIDE = SCENES.filter((s) => [45, 60, 90, 135].includes(s.yaw));
const bridge = (up: number): S.Step[] => set(S.supine(up), LIE);

describe('ponte in vista automatica', () => {
  it('LAB-99: 6 su 6 di lato e in diagonale; le mezze no', () => {
    every('ponte', LIE, bridge(1), 6, { scenes: SIDE, floor: true });
    every('ponte', LIE, bridge(0.35), 0, { floor: true });
  });

  it('LAB-100: dalla testa o dai piedi non conta e lo dice', () => {
    for (const yaw of [0, 180]) {
      const auto = createAuto('ponte');
      const skips = film(LIE, bridge(1), { yaw }, 15, true).map(
        (f, i) => auto.push((i * 1000) / 15, f, S.SIZE).skip,
      );
      expect(auto.count).toBe(0);
      expect(skips.filter((s) => s === 'vista').length).toBeGreaterThan(skips.length * 0.9);
    }
  });

  it('LAB-101: alzarsi, chinarsi e sedersi non contano', () => {
    const scenes = SIDE.filter((s) => s.yaw !== 90);
    every(
      'ponte',
      LIE,
      [
        [LIE, 2],
        [S.SIT, 1.5],
        [S.PICK, 1.5],
        [S.STAND, 1.5],
        [S.STAND, 2],
        [S.SIT, 1.5],
        [LIE, 2],
      ],
      0,
      { scenes, floor: true },
    );
    every('ponte', S.STAND, [[S.STAND, 1], ...times(3, rep(S.PICK, S.STAND))], 0, { floor: true });
  });
});

describe('flessioni: la vista si riconosce', () => {
  const at = (yaw: number, posture = S.pushup(0)) =>
    support(S.view(posture, { yaw }, true), S.SIZE);

  it('LAB-102: di fronte, di spalle, di lato e posizioni intermedie', () => {
    expect([0, 30, 180].map((y) => at(y))).toEqual(['fronte', 'fronte', 'fronte']);
    expect(at(90)).toBe('lato');
    expect([at(45), at(135)]).toEqual(['mezzo-fronte', 'mezzo-lato']);
  });

  it('LAB-103: in piedi o seduti non è un appoggio', () => {
    for (const yaw of YAWS) {
      expect([at(yaw, S.STAND), at(yaw, S.SIT)]).toEqual([null, null]);
    }
    expect(support(null, S.SIZE)).toBeNull();
    const hidden = S.view(S.pushup(0), {}).map((p) => ({ ...p, v: 0.1 }));
    expect(support(hidden, S.SIZE)).toBeNull();
  });
});

describe('prima del via e punti mancanti', () => {
  const stand = S.view(S.STAND, { yaw: 0 });
  const without = (indexes: number[]): Point[] =>
    stand.map((p, i) => (indexes.includes(i) ? { ...p, v: 0.1 } : p));
  const squat = exerciseById('squat');

  it('LAB-104: basta un lato per ogni parte; il consiglio nomina quella che manca', () => {
    expect(missingPart(without([28, 26, 12]))).toBeUndefined();
    expect(missingPart(without([27, 28]))).toBe('i piedi');
    expect(autoFraming(stand, squat, S.SIZE)).toBe(FRAMING_OK);
    expect(autoFraming(without([27, 28]), squat, S.SIZE)).toBe('Allontanati: non vedo i piedi.');
    expect(autoFraming(null, squat, S.SIZE)).toBe('Non ti vedo');
    const far = S.view(S.STAND, { distance: 12 });
    expect(autoFraming(far, squat, S.SIZE)).toBe('Avvicinati.');
  });

  it('LAB-105: come è girata la persona', () => {
    const seen = [0, 45, 90, 180].map((yaw) => facing(S.view(S.STAND, { yaw }), S.SIZE));
    expect(seen).toEqual(['fronte', 'diagonale', 'lato', 'fronte']);
  });
});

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

/** Sposta alcuni punti di `dx`, `dy` (frazioni dell'immagine): un errore del modello. */
const shift = (frame: Point[], indexes: number[], dx: number, dy = 0): Point[] =>
  frame.map((p, i) => (indexes.includes(i) ? { ...p, x: p.x + dx, y: p.y + dy } : p));
const count = (id: AutoId, steps: S.Step[], start = S.STAND, floor = false) =>
  run(id, film(start, steps, { yaw: 90 }, 15, floor)).count;

describe('i singoli controlli', () => {
  it('LAB-108: chi non si rialza fino in cima non conta', () => {
    const steps: S.Step[] = [[S.STAND, 2], ...times(4, rep(S.squat(1), S.squat(0.65)))];
    expect(count('squat', steps)).toBe(0);
  });

  it('LAB-109: spalle e bacino devono scendere insieme', () => {
    // Inchino con le ginocchia poco piegate: scendono le spalle, il bacino no.
    const bow: S.Posture = { ...S.STAND, hip: [-0.05, 0.45], shoulder: [0.24, 0.45] };
    expect(count('squat', set(bow))).toBe(0);
    // Il modello sbaglia il bacino: scende da solo.
    const stand = S.view(S.STAND, {});
    const low = shift(stand, [23, 24], 0, 0.1);
    const frames = [stand, low, stand, low, stand].flatMap((f) => Array<Point[]>(20).fill(f));
    expect(run('squat', frames).count).toBe(0);
  });

  it('LAB-110: di lato con il busto molto inclinato conta lo stesso', () => {
    const hip = S.squat(1).hip;
    const deep: S.Posture = { ...S.squat(1), shoulder: S.lean(hip, 68) };
    every('squat', S.STAND, set(deep), 6, { scenes: SCENES.filter((s) => s.yaw === 90) });
  });

  it('LAB-111: le caviglie sbagliate al ritorno non bastano a dire che si è camminato', () => {
    const frames = film(S.STAND, set(S.squat(1)), { yaw: 90 }).map((f, i) =>
      i > 30 ? shift(f, [27, 28], 0.1) : f,
    );
    expect(run('squat', frames).count).toBe(6);
  });

  it('LAB-112: ponte, prima del via non conta e i piedi devono restare fermi', () => {
    const frames = film(LIE, bridge(1), { yaw: 90 }, 15, true);
    const before = createAuto('ponte');
    frames.forEach((f, i) => before.push((i * 1000) / 15, f, S.SIZE, false));
    expect([before.ready, before.count]).toEqual([true, 0]);
    // I piedi scivolano sempre più in là.
    const sliding = frames.map((f, i) => shift(f, [27, 28], i * 0.002));
    const result = run('ponte', sliding);
    expect(result.count).toBeLessThan(6);
    expect(result.rejected['piedi spostati']).toBeGreaterThan(0);
  });

  it('LAB-113: ponte, con le spalle alzate o uno scheletro assurdo non si legge', () => {
    const lie = S.view(LIE, {}, true);
    const skip = (frame: Frame) => createAuto('ponte').push(0, frame, S.SIZE).skip;
    expect(skip(lie)).toBeUndefined();
    expect(skip(shift(lie, [11, 12], 0, -0.1))).toBe('postura');
    expect(skip(shift(lie, [15, 16], 0.4))).toBe('scheletro');
    expect(skip(null)).toBe('nessuno');
  });

  it('LAB-114: quasi di lato è di lato', () => {
    const near = { yaw: 80, height: 1.9, distance: 2.8 };
    expect(support(S.view(S.pushup(0), near, true), S.SIZE)).toBe('lato');
    expect(support(S.view(S.pushup(0), { ...near, yaw: 70 }, true), S.SIZE)).toBe('lato');
    expect(facing(S.view(S.STAND, near), S.SIZE)).toBe('lato');
  });

  it('LAB-115: in posizione intermedia si aspetta 10 s, poi vale la vista più vicina', () => {
    const turn = createTurn();
    expect(turn(0, 'mezzo-fronte')).toEqual({ view: null, forced: false });
    expect(turn(5000, 'lato')).toEqual({ view: 'lato', forced: false });
    // Il tempo non riparte dopo una vista chiara.
    expect(turn(9999, 'mezzo-lato')).toEqual({ view: null, forced: false });
    expect(turn(10_000, 'mezzo-fronte')).toEqual({ view: 'fronte', forced: true });
    expect(turn(11_000, 'lato')).toEqual({ view: 'fronte', forced: true });
    const other = createTurn();
    other(0, 'mezzo-lato');
    expect(other(10_000, 'mezzo-lato')).toEqual({ view: 'lato', forced: true });
    expect(createTurn()(99_000, 'fronte')).toEqual({ view: 'fronte', forced: false });
  });
});
