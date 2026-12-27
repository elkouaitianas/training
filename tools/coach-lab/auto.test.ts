import { describe, expect, it } from 'vitest';
import {
  autoFraming,
  createAuto,
  createTurn,
  facing,
  missingPart,
  riseThresholds,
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
      // Un po’ sì e un po’ no: una ripetizione (3 s) con le caviglie a posto, una no; il cambio avviene in basso.
      i > 30 && Math.floor((i - 5) / 45) % 2 ? shift(f, [27, 28], 0.1) : f,
    );
    expect(run('squat', frames).count).toBe(6);
  });

  it('LAB-112: ponte, prima del via non conta e i piedi devono restare fermi', () => {
    const frames = film(LIE, bridge(1), { yaw: 90 }, 15, true);
    const before = createAuto('ponte');
    frames.forEach((f, i) => before.push((i * 1000) / 15, f, S.SIZE, false));
    expect([before.ready, before.count]).toEqual([true, 0]);
    // I piedi scivolano sempre più in là.
    const sliding = frames.map((f, i) => shift(f, [27, 28], i * 0.0012));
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

/** La fotocamera del verbale di revisione: più stretta, inclinata, con errori che durano. */
const HARSH: S.Scene[] = [0, 30, 90, 135, 180].flatMap((yaw) =>
  (
    [
      [1.55, 2.5],
      [1.72, 3.3],
      [1.9, 3],
    ] as const
  ).map(([height, distance]) => ({ yaw, height, distance, focal: 950, tilt: 15 })),
);
/**
 * Come la pagina: `before` sono inquadratura e conto alla rovescia, in cui non si conta; il via
 * arriva alla fine, o fino a 3 s dopo se il riferimento in piedi non è di adesso.
 */
function session(id: AutoId, before: S.Step[], steps: S.Step[], scene: S.Scene, fps: number) {
  const pre = S.play(S.STAND, before, fps);
  const all = [...pre, ...S.play(before.at(-1)![0], steps, fps).slice(1)];
  const frames = S.noisy(
    all.map((p) => S.view(p, scene)),
    { pixels: 2, drift: 3 },
  );
  const auto = createAuto(id);
  let began = false;
  let lost = false;
  frames.forEach((f, i) => {
    const t = (i * 1000) / fps;
    const late = i - (pre.length - 1);
    began ||= late >= 0 && (auto.fresh(t) || late >= 3 * fps);
    auto.push(t, f, S.SIZE, began);
    lost ||= began && auto.lost(t);
  });
  return { count: auto.count, rejected: auto.rejected, lost };
}
const WAIT: S.Step[] = [[S.STAND, 7]];
const wrongIn = (
  id: AutoId,
  before: S.Step[],
  steps: S.Step[],
  expected: number,
  scenes: S.Scene[] = HARSH,
) =>
  scenes.flatMap((scene) =>
    [10, 17].flatMap((fps) => {
      const { count } = session(id, before, steps, scene, fps);
      return count === expected ? [] : [`${JSON.stringify(scene)} @${fps}: ${count}`];
    }),
  );
/** La stessa postura, spostata. */
const there = (at: readonly [number, number], steps: S.Step[]) =>
  steps.map(([p, s]): S.Step => [{ ...p, at }, s]);
const walk = (z: number): S.Step[] => [
  [{ ...step([0, z / 2]), feet: [[0.08, 0.1], S.STAND.feet[1]] }, 0.5],
  [step([0, z]), 0.5],
];
const deepSet = (n: number) => times(n, rep(S.squat(1), S.STAND));

describe('sequenze del verbale di revisione (T-927, primo giro)', () => {
  it.each([0.38, 0.5, 0.55, 0.6])(
    'LAB-116: affondi sul posto, passo %s fatto dopo il via: 6 su 6, le mezze no',
    (stride) => {
      const up = S.lunge(0, stride);
      const reps = (depth: number): S.Step[] => [
        [up, 1.5],
        [up, 1],
        ...times(6, rep(S.lunge(depth, stride), up)),
      ];
      expect(wrongIn('affondi', WAIT, reps(1), 6)).toEqual([]);
      expect(wrongIn('affondi', WAIT, reps(0.3), 0).length).toBeLessThanOrEqual(2);
    },
    20_000,
  );

  it('LAB-117: affondi alternati in avanti verso il telefono: errori in pochi casi', () => {
    const steps = [0, 1, 2, 3, 4, 5].flatMap((i): S.Step[] => {
      const up = S.lunge(0, 0.55, 0.275, i % 2);
      return [
        [up, 0.7],
        ...rep(S.lunge(1, 0.55, 0.275, i % 2), up, 1, 0.2),
        [S.STAND, 0.7],
        [S.STAND, 0.3],
      ];
    });
    // 30 serie: al massimo due sbagliate (resta un limite, dichiarato nel report).
    expect(wrongIn('affondi', WAIT, steps, 6).length).toBeLessThanOrEqual(2);
  }, 20_000);

  it.each([
    ['negli ultimi 2 s del conto', 2, 1],
    ['3 s prima del via', 4, 3],
  ])(
    'LAB-118: squat, mezzo passo indietro %s e poi 6 su 6',
    (_, left, after) => {
      const before: S.Step[] = [[S.STAND, 7 - left], ...walk(0.5), [step([0, 0.5]), after]];
      expect(wrongIn('squat', before, there([0, 0.5], deepSet(6)), 6)).toEqual([]);
    },
    20_000,
  );

  it('LAB-119: chi si sposta durante la serie viene avvisato, e fermandosi riprende a contare', () => {
    const away: S.Step[] = [[S.STAND, 1], ...walk(1.2), [step([0, 1.2]), 8]];
    const steps = [...away, ...there([0, 1.2], deepSet(6))];
    const result = session('squat', WAIT, steps, { yaw: 90, focal: 950, tilt: 15 }, 15);
    expect(result).toMatchObject({ count: 6, lost: false });
    // Senza fermarsi il riferimento resta quello di prima: la pagina deve saperlo.
    const moving: S.Step[] = [
      ...walk(1.2),
      ...there([0, 1.2], times(8, rep(S.squat(1), S.STAND, 1, 0.1))),
    ];
    expect(session('squat', WAIT, moving, { yaw: 90, focal: 950, tilt: 15 }, 15).lost).toBe(true);
  });

  it('LAB-120: i piedi che scivolano di 30 cm in 25 ripetizioni non fermano il conto', () => {
    const steps = Array.from({ length: 25 }, (_, i) =>
      there([(0.3 * (i + 1)) / 25, 0], rep(S.squat(1), S.STAND, 1, 0.2)),
    ).flat();
    expect(wrongIn('squat', WAIT, steps, 25)).toEqual([]);
  }, 30_000);

  it.each([8, 20])(
    'LAB-121: seduti %s s su una sedia e rialzati non è uno squat',
    (seconds) => {
      const sit: S.Step[] = [
        [S.CHAIR, 1.2],
        [S.CHAIR, seconds],
        [S.STAND, 1.2],
        [S.STAND, 3],
      ];
      expect(wrongIn('squat', WAIT, sit, 0)).toEqual([]);
    },
    20_000,
  );

  it('LAB-122: squat lento, 3 s giù e 3 s su con 3 s di pausa in basso: conta', () => {
    const slow = times(6, rep(S.squat(1), S.STAND, 3, 3));
    expect(
      wrongIn(
        'squat',
        WAIT,
        slow,
        6,
        SCENES.filter((s) => s.yaw <= 90),
      ),
    ).toEqual([]);
  }, 30_000);

  it('LAB-123: camminare 2 m via e tornare non conta', () => {
    const steps = [
      ...walk(0.7),
      ...walk(1.4),
      ...walk(2),
      [step([0, 2]), 2] as S.Step,
      ...walk(1.3),
      ...walk(0.6),
      ...walk(0),
      [S.STAND, 3] as S.Step,
    ];
    expect(wrongIn('squat', WAIT, steps, 0)).toEqual([]);
  }, 20_000);

  it('LAB-124: un passo di lato mentre si è giù: piedi spostati, non conta', () => {
    const moved = { ...S.squat(1), at: [0.35, 0] as const };
    const steps: S.Step[] = [
      [S.STAND, 1],
      [S.squat(1), 1.2],
      [moved, 0.5],
      [step([0.35, 0]), 1.2],
      [step([0.35, 0]), 2],
    ];
    const result = session('squat', WAIT, steps, { yaw: 90 }, 15);
    expect(result.count).toBe(0);
    expect(result.rejected['piedi spostati']).toBeGreaterThan(0);
  });

  it('LAB-125: giù con le mani a 12 cm da terra si sta prendendo qualcosa', () => {
    const reach: S.Posture = {
      ...S.squat(1),
      hands: [
        [0.1, 0.07],
        [0.1, 0.07],
      ],
    };
    const result = session('squat', WAIT, times(3, rep(reach, S.STAND)), { yaw: 90 }, 15);
    expect(result.count).toBe(0);
    expect(result.rejected['mani a terra']).toBeGreaterThan(0);
  });

  it('LAB-126: ponte visto quasi di testa: non si legge e lo dice', () => {
    const frame = S.view(LIE, { yaw: 28 }, true);
    expect(createAuto('ponte').push(0, frame, S.SIZE).skip).toBe('vista');
  });
});

/** `d` di `S.lunge` per arrivare con il bacino a `hip` stature. */
const depth = (stride: number, hip: number) => {
  const top = S.lunge(0, stride).hip[1];
  return (top - hip) / (top - 0.29);
};

describe('affondi di profondità normale (T-927, terzo giro)', () => {
  it.each([
    [0.38, 0.31],
    [0.38, 0.33],
    [0.38, 0.35],
    [0.5, 0.31],
    [0.5, 0.33],
    [0.6, 0.31],
    [0.6, 0.33],
  ])(
    'LAB-131: passo %s, bacino a %s stature: 6 su 6, prima o dopo il via',
    (stride, hip) => {
      const up = S.lunge(0, stride);
      const reps: S.Step[] = [...times(6, rep(S.lunge(depth(stride, hip), stride), up)), [up, 1]];
      expect(wrongIn('affondi', WAIT, [[up, 0.8], ...reps], 6)).toEqual([]);
      const early: S.Step[] = [
        [S.STAND, 4],
        [up, 0.8],
        [up, 2.2],
      ];
      expect(wrongIn('affondi', early, reps, 6)).toEqual([]);
    },
    20_000,
  );

  it('LAB-132: allontanarsi, avvicinarsi e camminare non sono affondi', () => {
    const steps: S.Step[] = [
      ...walk(1),
      ...walk(2),
      ...walk(1),
      ...walk(-0.5),
      [step([1, 0]), 1.5],
      [S.STAND, 2],
    ];
    expect(wrongIn('affondi', WAIT, steps, 0)).toEqual([]);
  }, 20_000);

  it('LAB-133: in ginocchio 6 s per le scarpe: troppo lungo', () => {
    const knee = S.lunge(1, 0.5);
    const steps: S.Step[] = [
      [knee, 1.2],
      [knee, 6],
      [S.STAND, 1.2],
      [S.STAND, 2],
    ];
    expect(wrongIn('affondi', WAIT, steps, 0)).toEqual([]);
    expect(session('affondi', WAIT, steps, { yaw: 90 }, 15).rejected).toEqual({
      'troppo lungo': 1,
    });
  }, 20_000);
});

describe('soglie di squat (T-927, secondo giro)', () => {
  it('LAB-127: risalire a metà non è tornare in piedi', () => {
    const half = S.squat(0.5);
    const steps: S.Step[] = [[S.STAND, 2], ...times(6, rep(S.squat(1), half))];
    expect(session('squat', WAIT, steps, { yaw: 90 }, 15).count).toBe(0);
  });

  it('LAB-128: chi è accovacciato o seduto non dà il riferimento in piedi', () => {
    const auto = createAuto('squat');
    for (let i = 0; i < 60; i++) auto.push(i * 100, S.view(S.CHAIR, {}), S.SIZE, false);
    expect(auto.ready).toBe(false);
  });

  it('LAB-129: avvicinati al telefono e mai fermi: il riferimento non vale più', () => {
    const near = [0, -1] as const;
    // Una ripetizione prima di avvicinarsi: poi il riferimento non si aggiorna più al volo.
    const steps = [
      ...rep(S.squat(1), S.STAND),
      ...walk(-1),
      ...there(near, times(8, rep(S.squat(1), S.STAND, 1, 0.1))),
    ];
    expect(session('squat', WAIT, steps, { yaw: 90 }, 15).lost).toBe(true);
  });

  it('LAB-130: alzarsi più lontano e restare lì non completa una ripetizione', () => {
    const far = step([0, 0.5]);
    const steps: S.Step[] = [
      [S.STAND, 1],
      [S.squat(1), 1.2],
      [far, 1.2],
      [far, 5],
    ];
    expect(session('squat', WAIT, steps, { yaw: 90 }, 15).count).toBe(0);
  });
});

describe('soglie scritte nei risultati (T-927, terzo giro)', () => {
  it('LAB-138: la prima è quella in basso, la seconda quella in alto', () => {
    expect(riseThresholds('squat')).toEqual({ lo: 72, hi: 90 });
    const lunge = riseThresholds('affondi');
    expect(lunge.lo).toBeLessThan(lunge.hi);
  });
});

describe('affondi, il passo durante il conto (T-927, terzo giro)', () => {
  it.each([0.38, 0.6])('LAB-139: passo %s, al via il riferimento è già di adesso', (stride) => {
    const up = S.lunge(0, stride);
    // Piedi uniti fino all'inizio del conto, poi il passo; il via arriva 5 s dopo.
    const steps: S.Step[] = [
      [S.STAND, 2],
      [up, 1],
      [up, 4],
    ];
    for (const scene of HARSH) {
      const auto = createAuto('affondi');
      const frames = S.noisy(
        S.play(S.STAND, steps, 15).map((p) => S.view(p, scene)),
        { pixels: 2, drift: 3 },
      );
      frames.forEach((f, i) => auto.push((i * 1000) / 15, f, S.SIZE, false));
      expect(auto.fresh(((frames.length - 1) * 1000) / 15), JSON.stringify(scene)).toBe(true);
    }
  });
});

describe('affondi, ogni regola ha la sua prova (T-927, terzo giro)', () => {
  const up = S.lunge(0, 0.45);
  /** Senza rumore: si conta dal primo fotogramma dopo `before`. */
  function film3(before: S.Step[], steps: S.Step[], scene: S.Scene = {}, start = S.STAND) {
    const pre = S.play(start, before, 15);
    const all = [...pre, ...S.play(before.at(-1)![0], steps, 15).slice(1)];
    return { frames: all.map((p): Frame => S.view(p, scene)), via: pre.length };
  }
  function play3({ frames, via }: { frames: Frame[]; via: number }) {
    const auto = createAuto('affondi');
    const angles: number[] = [];
    let lost = false;
    frames.forEach((f, i) => {
      const reading = auto.push((i * 1000) / 15, f, S.SIZE, i >= via);
      angles.push(reading.angle ?? 0);
      lost ||= auto.lost((i * 1000) / 15);
    });
    return { count: auto.count, rejected: auto.rejected, ready: auto.ready, angles, lost };
  }
  const ready: S.Step[] = [
    [S.STAND, 2],
    [up, 1],
    [up, 2],
  ];
  /** Frazione `d` dell’affondo, e ritorno in cima. */
  const down = (d: number) => rep(S.lunge(d, 0.45), up);

  it('LAB-140: mezzo affondo, anche dopo un molleggio, non conta', () => {
    const after: S.Step[] = [[S.STAND, 2]];
    const steps: S.Step[] = [[up, 1], [up, 1], ...down(0.2), ...down(0.42), [up, 1]];
    expect(play3(film3(after, steps)).count).toBe(0);
  });

  it('LAB-141: chi è già divaricato e non si è mai visto a piedi uniti: il mezzo non conta', () => {
    const steps = times(3, down(0.4));
    expect(play3(film3([[up, 3]], steps, {}, up)).count).toBe(0);
    expect(play3(film3([[up, 3]], times(3, down(1)), {}, up)).count).toBe(3);
  });

  it('LAB-142: il telefono più o meno inclinato dà lo stesso segnale', () => {
    const at = (tilt: number) =>
      Math.min(...play3(film3(ready, down(1), { tilt, distance: 3.2 })).angles.filter(Boolean));
    expect(Math.abs(at(5) - at(18))).toBeLessThan(3);
  });

  it('LAB-143: due fotogrammi sbagliati non sono un affondo', () => {
    const { frames, via } = film3(ready, [[up, 3]]);
    const low = shift(frames[via + 10] as Point[], [23, 24], 0, 0.1);
    frames.splice(via + 10, 2, low, low);
    expect(play3({ frames, via }).count).toBe(0);
  });

  it('LAB-144: chi sparisce mentre è giù e ricompare in piedi non ha fatto un affondo', () => {
    const { frames, via } = film3(ready, [
      [S.lunge(1, 0.45), 1.2],
      [up, 0],
      [up, 2],
    ]);
    const bottom = via + 17;
    frames.splice(bottom, 1, ...Array<Frame>(30).fill(null));
    expect(play3({ frames, via }).count).toBe(0);
  });

  it('LAB-145: seduti per terra o prendendo da terra si viene scartati', () => {
    const sit: S.Posture = { ...S.SIT, hands: S.STAND.hands };
    const sat = play3(
      film3(ready, [
        [sit, 1.5],
        [sit, 1],
        [up, 1.5],
        [up, 1],
      ]),
    );
    expect(sat.count).toBe(0);
    expect(sat.rejected['seduto']).toBeGreaterThan(0);
    const pick = play3(
      film3(
        [[S.STAND, 3]],
        [
          [S.PICK, 1.2],
          [S.STAND, 1.2],
          [S.STAND, 1],
        ],
      ),
    );
    expect(pick.count).toBe(0);
    expect(pick.rejected['mani a terra']).toBeGreaterThan(0);
  });

  it('LAB-146: la discesa iniziata prima del via non conta', () => {
    const steps: S.Step[] = [...rep(S.lunge(1, 0.45), up).slice(2), [up, 1]];
    expect(play3(film3([...ready, [S.lunge(1, 0.45), 1.2]], steps)).count).toBe(0);
  });

  it('LAB-147: fermi in cima non c’è avviso; fermi in basso sì', () => {
    expect(play3(film3(ready, [[up, 8]])).lost).toBe(false);
    expect(
      play3(
        film3(ready, [
          [S.lunge(1, 0.45), 1.2],
          [S.lunge(1, 0.45), 8],
        ]),
      ).lost,
    ).toBe(true);
  });

  it('LAB-148: accovacciati non si dà il riferimento', () => {
    expect(play3(film3([[S.CHAIR, 4]], [], {}, S.CHAIR)).ready).toBe(false);
  });

  it('LAB-149: in movimento il riferimento non è di adesso', () => {
    const auto = createAuto('affondi');
    const { frames } = film3([[S.STAND, 2], ...times(4, rep(S.squat(0.7), S.STAND, 0.5, 0))], []);
    frames.forEach((f, i) => auto.push((i * 1000) / 15, f, S.SIZE, false));
    expect(auto.fresh(((frames.length - 1) * 1000) / 15)).toBe(false);
  });
});

describe('affondi, soglie fissate senza rumore (T-927, terzo giro)', () => {
  /** 2 s a piedi uniti prima del via, poi `steps`; `edit` rovina i fotogrammi dopo il via. */
  function total(
    steps: S.Step[],
    { scene = {}, before = [[S.STAND, 2]] as S.Step[], start = S.STAND, edit = keep } = {},
  ) {
    const pre = S.play(start, before, 15);
    const all = [...pre, ...S.play(before.at(-1)![0], steps, 15).slice(1)];
    const auto = createAuto('affondi');
    all.forEach((p, i) => {
      auto.push((i * 1000) / 15, edit(S.view(p, scene), i - pre.length), S.SIZE, i >= pre.length);
    });
    return auto.count;
  }
  const keep = (f: Point[], after: number) => (after < -1e9 ? [] : f);
  const lunge = (stride: number, d: number) => rep(S.lunge(d, stride), S.lunge(0, stride));
  const inPlace = (stride: number): S.Step[] => [
    [S.lunge(0, stride), 1],
    [S.lunge(0, stride), 1],
  ];
  const ready = (stride: number): S.Step[] => [
    [S.STAND, 2],
    [S.lunge(0, stride), 1],
    [S.lunge(0, stride), 2],
  ];
  /** Le caviglie viste più in alto di `dy` per `frames` fotogrammi dopo il via. */
  const ankles = (dy: number, frames: number) => (f: Point[], after: number) =>
    after >= 0 && after < frames ? shift(f, [27, 28], 0, dy) : f;

  it('LAB-150: passo fatto dopo il via e poi un mezzo affondo: non conta', () => {
    expect(total([...inPlace(0.38), ...times(3, lunge(0.38, 0.45))])).toBe(0);
  });

  it('LAB-151: già divaricati, passo corto: l’affondo conta, il mezzo no', () => {
    const up = S.lunge(0, 0.38);
    const split = { before: [[up, 3]] as S.Step[], start: up };
    expect(total(times(3, lunge(0.38, 0.55)), split)).toBe(3);
    expect(total(times(3, lunge(0.38, 0.3)), split)).toBe(0);
  });

  it('LAB-152: dopo un molleggio la cima riparte dalla posa divaricata', () => {
    const steps = [...inPlace(0.5), ...lunge(0.5, 0.25), ...times(3, lunge(0.5, 0.45))];
    expect(total(steps)).toBe(0);
  });

  it('LAB-153: un piccolo rimbalzo mentre si scende non fa perdere l’affondo', () => {
    const bounce: S.Step[] = [
      [S.lunge(0.2, 0.38), 0.6],
      [S.lunge(0.15, 0.38), 0.3],
      ...lunge(0.38, 0.55),
    ];
    expect(total(times(3, bounce), { before: ready(0.38) })).toBe(3);
  });

  it('LAB-154: le caviglie alzate per poco non spostano il pavimento, a lungo sì', () => {
    const steps = (d: number): S.Step[] => [[S.lunge(0, 0.38), 2], ...times(4, lunge(0.38, d))];
    const before = ready(0.38);
    expect(total(steps(0.35), { before, edit: ankles(-0.06, 60) })).toBe(0);
    expect(total(steps(0.45), { before, edit: ankles(-0.06, 300) })).toBe(4);
  });

  it('LAB-155: in piedi più alti di quanto visto all’inizio: vale prima del via', () => {
    const up = S.lunge(0, 0.6);
    const before: S.Step[] = [
      [up, 2],
      [S.STAND, 1],
      [S.STAND, 3],
      [up, 1],
      [up, 1],
    ];
    const scene = { yaw: 0, height: 1.9, distance: 3 };
    expect(total(times(3, lunge(0.6, 0.45)), { before, start: up, scene })).toBe(0);
  });

  it('LAB-156: uno scarto non si trascina sulle ripetizioni dopo', () => {
    const steps: S.Step[] = [
      [S.PICK, 1.2],
      [S.STAND, 1.2],
      ...inPlace(0.45),
      ...times(3, lunge(0.45, 1)),
    ];
    expect(total(steps)).toBe(3);
  });
});

describe('squat, allontanarsi con il busto letto male (T-927, dati veri)', () => {
  /** Lontano il modello mette il bacino più in basso: gambe su busto cala del 14%, come dal vero. */
  const wrongHip = (frames: Point[][], from: number, to: number) =>
    frames.map((f, i) => (i > from && i < to ? shift(f, [23, 24], 0, 0.009) : f));
  const away: S.Step[] = [[S.STAND, 2], ...walk(1), ...walk(2), [step([0, 2]), 2], [S.STAND, 2]];

  it.each([0, 45, 90, 180])('LAB-157: a %s gradi allontanarsi e tornare non conta', (yaw) => {
    const frames = film(S.STAND, [...away, [S.STAND, 2]], { yaw });
    expect(run('squat', wrongHip(frames, 45, 120)).count).toBe(0);
  });

  it('LAB-158: dopo essersi allontanati e tornati gli squat contano tutti', () => {
    const steps = [...away, [S.STAND, 2] as S.Step, ...deepSet(6)];
    for (const yaw of [0, 45, 90, 180]) {
      expect(run('squat', wrongHip(film(S.STAND, steps, { yaw }), 45, 120)).count).toBe(6);
    }
  });
});

describe('correzioni dai dati veri (T-928)', () => {
  /** Squat con le braccia tese in basso: in fondo i polsi a `y` stature da terra. */
  const reaching = (y: number): S.Posture => ({
    ...S.squat(1),
    hands: [
      [0.16, y],
      [0.16, y],
    ],
  });
  const clean = (steps: S.Step[], yaw: number) =>
    run(
      'squat',
      S.play(S.STAND, steps, 15).map((p) => S.view(p, { yaw })),
    );

  it('LAB-159: ponte non pieno 6 su 6, a metà ampiezza zero di lato', () => {
    every('ponte', LIE, bridge(0.65), 6, {
      scenes: SIDE.filter((x) => x.yaw !== 135),
      floor: true,
    });
    // Metà ampiezza. Da 90 gradi in su il rumore o la diagonale possono farlo contare: limite noto.
    every('ponte', LIE, bridge(0.5), 0, {
      scenes: SIDE.filter((x) => x.yaw < 90),
      floor: true,
    });
  });

  it('LAB-160: le braccia tese fin quasi a terra nello squat non scartano', () => {
    // Polsi a circa 0,045 altezze di spalle sopra le caviglie.
    for (const yaw of [45, 90, 135]) expect(clean(set(reaching(0.08)), yaw).count).toBe(6);
  });

  it('LAB-161: squat non profondi, al limite della soglia: il ginocchio non li scarta', () => {
    for (const yaw of [45, 90]) expect(clean(set(S.squat(0.75)), yaw).count).toBe(6);
  });

  it('LAB-162: ponte, le due soglie: 0,35 per il riposo e 0,45 in alto', () => {
    // Di lato e senza rumore. Il segnale è circa 32 e 34 a riposo 0,35 e 0,38, 38 a 0,43;
    // in cima circa 43 ad ampiezza 0,5 e 46 a 0,55.
    const count = (rest: number, up: number) => {
      const low = S.supine(rest);
      const frames = S.play(low, set(S.supine(up), low), 15);
      return run(
        'ponte',
        frames.map((p) => S.view(p, {}, true)),
      ).count;
    };
    expect([count(0.35, 1), count(0.38, 1), count(0.43, 1)]).toEqual([6, 6, 0]);
    expect([count(0, 0.5), count(0, 0.55)]).toEqual([0, 6]);
  });

  it('LAB-163: anche con lo scheletro illeggibile in basso le braccia tese non scartano', () => {
    const steps = set(reaching(0.077));
    const frames = S.play(S.STAND, steps, 15).map((p) => {
      const f = S.view(p, {});
      // Il naso lontanissimo, come quando il modello sbaglia la testa: solo a mani basse.
      return p.hands[0][1] < 0.09 ? f.map((q, i) => (i === 0 ? { ...q, y: q.y - 0.5 } : q)) : f;
    });
    expect(run('squat', frames).count).toBe(6);
  });

  it('LAB-164: affondi, le ginocchia coperte non fermano né l’avviso né il conteggio', () => {
    const hide = (frame: Point[]) =>
      frame.map((p, i) => (i === 25 || i === 26 ? { ...p, v: 0.1 } : p));
    const stand = hide(S.view(S.lunge(0), {}));
    expect(autoFraming(stand, exerciseById('affondi'), S.SIZE)).toBe(FRAMING_OK);
    expect(autoFraming(stand, exerciseById('squat'), S.SIZE)).toBe(
      'Allontanati: non vedo le ginocchia.',
    );
    const frames = film(S.lunge(0), set(S.lunge(1), S.lunge(0)), { yaw: 90 }).map(hide);
    expect(run('affondi', frames).count).toBe(6);
  });
});

describe('riferimento aggiornabile e ponte più sicuro (T-929)', () => {
  /** Conta dal primo fotogramma, come dopo un via immediato. */
  const counted = (id: AutoId, steps: S.Step[], scene: S.Scene = {}, floor = false) => {
    const auto = createAuto(id);
    S.play(steps[0]![0], steps, 15).forEach((p, i) =>
      auto.push((i * 1000) / 15, S.view(p, scene, floor), S.SIZE, i > 15),
    );
    return auto.count;
  };

  it('LAB-173: squat, chi si sposta prima della prima ripetizione riparte da lì', () => {
    for (const z of [0.6, -0.6]) {
      const at = (p: S.Posture): S.Posture => ({ ...p, at: [0, z] });
      const steps: S.Step[] = [
        [S.STAND, 2],
        [at(S.STAND), 0.8],
        [at(S.STAND), 1.3],
        ...times(3, rep(at(S.squat(1)), at(S.STAND))),
      ];
      expect([z, counted('squat', steps, { yaw: 90 })]).toEqual([z, 3]);
    }
  });

  it('LAB-174: affondi, l’altezza in piedi si aggiorna fino alla prima ripetizione', () => {
    /** Di lato, con il busto e il bacino in pixel da terra. */
    const body = (hip: number, torso = 100): Point[] => {
      const points: Point[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0.9 }));
      const floor = 600;
      for (const [i, y] of [
        [11, floor - hip - torso],
        [23, floor - hip],
        [25, floor - hip / 2],
        [27, floor],
      ] as const) {
        points[i] = points[i + 1] = { x: 0.5, y: y / S.SIZE.h, v: 0.9 };
      }
      return points;
    };
    const run = (stood: number) => {
      const auto = createAuto('affondi');
      let t = 0;
      const hold = (hip: number, seconds: number, counting = true) => {
        for (let i = 0; i < seconds * 15; i++) {
          auto.push((t += 66), body(hip), S.SIZE, counting);
        }
      };
      hold(180, 2, false);
      hold(stood, 5);
      // In fondo: 0,72 dell'altezza presa prima del via.
      hold(128, 1);
      hold(stood, 1);
      return auto.count;
    };
    expect(run(180)).toBe(0);
    expect(run(196)).toBe(1);
  });

  /** Ponte di lato: `back` è quanto le spalle stanno indietro rispetto ai piedi. */
  const near = (up: number, back: number): S.Posture => {
    const p = S.supine(up);
    return { ...p, shoulder: [-back, p.shoulder[1]], hip: [-back / 2, p.hip[1]] };
  };
  /** `seconds` 0: subito in cima, senza i fotogrammi di mezzo. */
  const bridge = (rest: S.Posture, top: S.Posture, seconds = 1.2): S.Step[] => [
    [rest, 1.5],
    ...times(3, rep(top, rest, seconds, 0.8)),
  ];
  const LYING = near(0, 0.58);

  it('LAB-175: la salita con le spalle molto più vicine ai piedi non vale', () => {
    const to = (back: number) => counted('ponte', bridge(LYING, near(1, back), 0), {}, true);
    expect(to(0.58)).toBe(3);
    // 0,9 del riposo vale, 0,66 no.
    expect(to(0.52)).toBe(3);
    expect(to(0.38)).toBe(0);
    // La soglia è 0,8: a 0,84 vale, a 0,75 no.
    expect(to(0.49)).toBe(3);
    expect(to(0.435)).toBe(0);
  });

  it('LAB-176: il riferimento è l’ultimo riposo, non il primo', () => {
    // Ci si sposta e si riposa più raccolti: da lì il ponte vale.
    const closer = near(0, 0.4);
    const steps: S.Step[] = [
      [LYING, 1.5],
      [closer, 2],
      [closer, 1],
      ...times(3, rep(near(1, 0.4), closer)),
    ];
    expect(counted('ponte', steps, {}, true)).toBe(3);
  });

  /** Tratti uno dopo l'altro, a 15 analisi al secondo: `null` = non c'è nessuno. */
  const parts = (...list: [S.Step[] | number, boolean, S.Scene?][]) => {
    const auto = createAuto('ponte');
    let t = 0;
    for (const [steps, counting, scene] of list) {
      const frames =
        typeof steps === 'number'
          ? Array<null>(steps * 15).fill(null)
          : S.play(steps[0]![0], steps, 15).map((p) => S.view(p, scene, true));
      for (const frame of frames) auto.push((t += 66), frame, S.SIZE, counting);
    }
    return auto.count;
  };
  const DOWN = S.supine(0);
  const bridges = (n: number, rest = DOWN, top = S.supine(1)) => times(n, rep(top, rest, 1, 0.3));
  const CLOSE = { distance: 1.8 };
  const FAR = { distance: 2.4 };
  const lie = (seconds: number, p = DOWN): S.Step[] => [[p, seconds]];

  it('LAB-184: telefono più lontano prima del via, vale la posa del via', () => {
    // Senza buco né un secondo da fermi: conta solo che al via si riparte.
    expect(
      parts(
        [lie(3), false, CLOSE],
        [lie(0.3), false, FAR],
        [[...lie(0.3), ...times(6, rep(S.supine(1), DOWN, 0.6, 0.1))], true, FAR],
      ),
    ).toBe(6);
  });

  it('LAB-185: piedi avvicinati di 21 cm a bacino alto, si continua a contare', () => {
    const closer = (p: S.Posture): S.Posture => {
      const foot: S.P = [-0.21 / 1.72, p.feet[0][1]];
      return { ...p, feet: [foot, foot] };
    };
    const up = S.supine(1);
    const steps: S.Step[] = [
      ...lie(2),
      ...bridges(3),
      [up, 1],
      [closer(up), 0.6],
      [closer(DOWN), 1],
      [closer(DOWN), 1],
      ...bridges(7, closer(DOWN), closer(up)),
    ];
    expect(parts([steps, true])).toBe(10);
  });

  it('LAB-186: telefono spostato in serie, da sdraiati e fermi si riparte', () => {
    const before: [S.Step[], boolean, S.Scene] = [[...lie(2), ...bridges(3)], true, CLOSE];
    // Spostato senza uscire dall'immagine: basta un secondo da fermi.
    expect(parts(before, [[...lie(2), ...bridges(3)], true, FAR])).toBe(6);
    // Dopo più di un secondo senza nessuno il riposo di prima non vale, anche senza fermarsi.
    expect(parts(before, [3, true], [[...lie(0.3), ...bridges(3)], true, FAR])).toBe(6);
  });

  it('LAB-189: ponte in diagonale, il lato lontano che va e viene non fa scartare le salite', () => {
    // Prima il piede lontano, poi la spalla (contano in media: serve uno scarto doppio).
    for (const [far, near, other, gap] of [
      [27, 28, 12, 0.06],
      [11, 12, 28, 0.12],
    ] as const) {
      const auto = createAuto('ponte');
      const steps = [...lie(2), ...bridges(6)];
      S.play(steps[0]![0], steps, 15).forEach((p, i) => {
        const frame = S.view(p, FAR, true);
        // Di tre quarti il lato lontano ha un'altra x; qui si vede solo mentre si sale.
        const seen = frame[near]!;
        const inward = Math.sign(frame[other]!.x - seen.x) * gap;
        frame[far] = { ...seen, x: seen.x + inward, v: p.hip[1] > 0.08 ? 0.6 : 0.4 };
        auto.push(i * 66, frame, S.SIZE, true);
      });
      expect([far, auto.count]).toEqual([far, 6]);
    }
  });

  it('LAB-190: sdraiati 20 cm più in là, la prima ripetizione conta', () => {
    const there = (p: S.Posture): S.Posture => ({ ...p, at: [0.2, 0] });
    const then: S.Step[] = [
      ...lie(2, there(DOWN)),
      ...bridges(10, there(DOWN), there(S.supine(1))),
    ];
    // Prima del via, senza uscire: al via il riposo dei piedi riparte.
    expect(parts([lie(2), false, FAR], [then, true, FAR])).toBe(10);
    // In serie, dopo essere usciti.
    expect(parts([lie(2), true, FAR], [3, true], [then, true, FAR])).toBe(10);
  });
});
