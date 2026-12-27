import { describe, expect, it } from 'vitest';
import { createCalibration, createCounter, createTally } from '../../src/domain/coach/count';
import { createDetector, type Delegate } from '../../src/platform/coach/detector';
import {
  exerciseById,
  exerciseFor,
  format,
  framing,
  FRAMING_OK,
  isPlausible,
  measure,
  mismatch,
  position,
  type Frame,
  type Point,
} from '../../src/domain/coach/pose';
import {
  describeReasons,
  loadDelegate,
  loadSeries,
  saveDelegate,
  saveSeries,
  toText,
  totals,
  type Series,
} from './results';

const front = exerciseFor('flessioni', 'fronte');
const SIZE = { w: 1280, h: 720 };
/** Telefono per terra in orizzontale: camera a 8 cm, che guarda dritto. */
const CAMERA_HEIGHT = 0.08;

/** Un punto del mondo in metri: a destra, in alto, lontano dal telefono. */
type V = [x: number, y: number, z: number];

interface Body {
  /** Altezza delle spalle e distanza dal telefono. */
  shoulder: number;
  z: number;
  /** Mani: metà della distanza tra i polsi, altezza e spostamento in profondità. */
  hand: number;
  wrist?: number;
  reach?: number;
  /** Altezza delle anche; in piedi il corpo non va indietro. */
  upright?: boolean;
  /** Rotazione attorno alla verticale: 90 = di lato. */
  yaw?: number;
  /** Metà della larghezza delle spalle. */
  half?: number;
  /** Focale in pixel: 800 è una frontale da circa 75°. */
  focal?: number;
}

/** I 33 punti di una persona in appoggio (o in piedi) visti in prospettiva. */
function body({
  shoulder,
  z,
  hand,
  wrist = 0.05,
  reach = 0,
  upright = false,
  yaw = 0,
  focal = 800,
  half = 0.19,
}: Body): Point[] {
  const turn = (yaw * Math.PI) / 180;
  /** Il busto va dalle spalle all'indietro; in piedi va in basso. */
  const along = (length: number, height: number, x: number): V =>
    upright ? [x, shoulder - length, z] : [x, height, z + length];
  const points: Point[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0 }));
  const put = (i: number, [x, y, depth]: V, v = 0.95) => {
    const [dx, dz] = [x, depth - z - 0.5];
    const rx = dx * Math.cos(turn) - dz * Math.sin(turn);
    const rz = dx * Math.sin(turn) + dz * Math.cos(turn) + z + 0.5;
    points[i] = {
      x: (SIZE.w / 2 + (focal * rx) / rz) / SIZE.w,
      y: (SIZE.h / 2 - (focal * (y - CAMERA_HEIGHT)) / rz) / SIZE.h,
      v,
    };
  };
  put(0, [0, shoulder + (upright ? 0.22 : 0.03), upright ? z : z - 0.2]);
  [-1, 1].forEach((side, i) => {
    const s: V = [side * half, shoulder, z];
    const w: V = [side * hand, wrist, z + reach];
    const chord = Math.hypot(w[0] - s[0], w[1] - s[1], w[2] - s[2]);
    // Gomito: a metà, spostato in fuori quanto serve alle due ossa di 29 cm.
    const out = Math.sqrt(Math.max(0, 0.29 ** 2 - (chord / 2) ** 2));
    put(11 + i, s);
    put(13 + i, [(s[0] + w[0]) / 2 + side * out, (s[1] + w[1]) / 2, (s[2] + w[2]) / 2]);
    put(15 + i, w);
    // Di fronte le gambe sono nascoste: il modello le mette a caso, poco visibili.
    put(23 + i, along(0.5, shoulder * 0.65, side * 0.1), 0.6);
    put(25 + i, along(0.95, shoulder * 0.33, side * 0.1), 0.2);
    put(27 + i, along(1.35, 0.1, side * 0.1), 0.2);
  });
  return points;
}

const FPS = 20;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Altezza delle spalle a braccia tese, con le mani a `hand` dal centro. */
const top = (hand: number) => Math.sqrt(0.56 ** 2 - (hand - 0.19) ** 2) + 0.05;

interface Set {
  z?: number;
  hand?: number;
  /** Frazione della discesa completa. */
  depth?: number;
  reps?: number;
}

/** `reps` flessioni di 2 s: in basso le spalle sono a 18 cm. */
function pushups({ z = 2, hand = 0.25, depth = 1, reps = 5 }: Set = {}): Point[][] {
  return Array.from({ length: reps * 2 * FPS + FPS }, (_, i) => {
    const t = Math.min(i / (2 * FPS), reps);
    const down = (1 - Math.cos(2 * Math.PI * t)) / 2;
    return body({ shoulder: mix(top(hand), 0.18, down * depth), z, hand });
  });
}

function count(frames: Frame[], thresholds = front.thresholds) {
  const counter = createCounter(front.rest, thresholds);
  frames.forEach((f, i) => {
    const m = measure(f, front, SIZE);
    counter.push((i * 1000) / FPS, m.angle, m.hip, m.hands);
  });
  return counter.count;
}

function noisy(frames: Point[][], pixels: number): Point[][] {
  let seed = 7;
  const noise = () => ((seed = (seed * 48271) % 2147483647) / 2147483647 - 0.5) * 2 * pixels;
  return frames.map((f) =>
    f.map((p) => ({ ...p, x: p.x + noise() / SIZE.w, y: p.y + noise() / SIZE.h })),
  );
}

const still = (frame: Point[], seconds: number) =>
  Array.from({ length: seconds * FPS }, () => frame);
/** Passaggio graduale tra due posizioni. */
const move = (a: Body, b: Body, seconds: number) =>
  Array.from({ length: seconds * FPS }, (_, i) => {
    const t = i / (seconds * FPS - 1);
    return body({
      ...a,
      shoulder: mix(a.shoulder, b.shoulder, t),
      z: mix(a.z, b.z, t),
      hand: mix(a.hand, b.hand, t),
      wrist: mix(a.wrist ?? 0.05, b.wrist ?? 0.05, t),
      reach: mix(a.reach ?? 0, b.reach ?? 0, t),
    });
  });

const plank: Body = { shoulder: top(0.25), z: 2, hand: 0.25 };

describe('flessioni di fronte', () => {
  it('LAB-52: il segnale è il rapporto tra altezza e larghezza delle spalle', () => {
    const at = (shoulder: number, z = 2) =>
      measure(body({ shoulder, z, hand: 0.19 }), front, SIZE).angle!;
    // (0,61 − 0,05) / 0,38 e (0,18 − 0,05) / 0,38, a ogni distanza.
    for (const z of [1.5, 2, 3]) {
      expect(at(0.61, z)).toBeCloseTo(147.4, 0);
      expect(at(0.18, z)).toBeCloseTo(34.2, 0);
    }
    expect(front.thresholds).toEqual({ lo: 90, hi: 105 });
    expect(measure(body(plank), front, SIZE).hands!.scale).toBeCloseTo(152, 0);
  });

  it('LAB-53: 5 su 5 da 1,5 a 3 m, mani strette e larghe', () => {
    for (const z of [1.5, 2, 3]) {
      for (const hand of [0.05, 0.19, 0.3, 0.45]) {
        expect([z, hand, count(pushups({ z, hand }))]).toEqual([z, hand, 5]);
      }
    }
  });

  it('LAB-54: con il rumore sui punti il conteggio non cambia', () => {
    for (const z of [1.5, 3]) expect(count(noisy(pushups({ z }), 4))).toBe(5);
  });

  it('LAB-55: le mezze ripetizioni non contano', () => {
    expect(count(pushups({ depth: 0.5 }))).toBe(0);
  });

  /** 6 ripetizioni di 2 s (o più lente) fino a `bottom` metri, con spalle di 36 cm. */
  const down = (bottom: number, seconds = 2, z = 2) =>
    Array.from({ length: (6 * seconds + 1) * FPS }, (_, i) => {
      const t = Math.min(i / (seconds * FPS), 6);
      const depth = (1 - Math.cos(2 * Math.PI * t)) / 2;
      const shoulder = mix(top(0.25), bottom, depth);
      return body({ shoulder, z, hand: 0.25, half: 0.18 });
    });

  it('LAB-79: basta scendere con le spalle a 33 cm, il braccio circa parallelo', () => {
    for (const z of [1.5, 2, 3]) expect(count(down(0.33, 2, z))).toBe(6);
    // La soglia di prima (0,75) ne perdeva.
    expect(count(down(0.33), { lo: 75, hi: 105 })).toBe(0);
  });

  it('LAB-80: le mezze ripetizioni restano a 0, anche con il rumore', () => {
    // Spalle a 43 cm in fondo, contro i 61 a braccia tese.
    for (const z of [1.5, 2, 3]) {
      expect(count(down(0.43, 2, z))).toBe(0);
      expect(count(noisy(down(0.43, 2, z), 3))).toBe(0);
    }
  });

  it('LAB-81: con le soglie vicine il rumore non raddoppia', () => {
    for (const bottom of [0.18, 0.28, 0.33]) {
      for (const seconds of [2, 6]) {
        expect([bottom, seconds, count(noisy(down(bottom, seconds), 4))]).toEqual([
          bottom,
          seconds,
          6,
        ]);
      }
    }
  });

  it('LAB-56: punti persi: un buco breve non toglie, uno lungo annulla quella ripetizione', () => {
    const lose = (from: number, frames: number) =>
      pushups().map((f, i) =>
        i >= from && i < from + frames
          ? f.map((p, j) => (j === 15 ? { ...p, v: 0.1 } : p))
          : (f as Frame),
      );
    expect(count(lose(16, 8))).toBe(5);
    expect(count(lose(8, 24))).toBe(4);
    expect(measure(lose(0, 1)[0]!, front, SIZE)).toMatchObject({
      angle: null,
      skip: 'punti',
      missing: 'le mani',
    });
  });

  it('LAB-57: chi si alza, si inginocchia o cammina non conta', () => {
    const wide = { focal: 450 };
    const floor: Body = { ...plank, ...wide };
    const kneeling: Body = { ...floor, shoulder: 0.95, wrist: 0.55, reach: 0.2, hand: 0.22 };
    const standing: Body = { ...floor, shoulder: 1.45, wrist: 0.85, hand: 0.24, upright: true };
    const getUp = [
      ...still(body(floor), 2),
      ...move(floor, kneeling, 2),
      ...move(kneeling, floor, 2),
      ...move(floor, kneeling, 1),
      ...move({ ...kneeling, upright: true }, standing, 2),
    ];
    expect(count(getUp)).toBe(0);
    const walk = move({ ...standing, z: 4 }, { ...standing, z: 1.6 }, 4);
    expect(count(walk)).toBe(0);
    // Camminando le mani salgono all'altezza delle spalle e ridiscendono.
    const raise = (z: number, wrist: number): Body => ({ ...standing, z, wrist });
    const swing = [
      ...move(raise(4, 0.85), raise(3.4, 0.85), 1),
      ...move(raise(3.4, 0.85), raise(2.8, 1.35), 1),
      ...move(raise(2.8, 1.35), raise(2.2, 0.85), 1),
      ...still(body(raise(2.2, 0.85)), 1),
    ];
    expect(count(swing)).toBe(0);
  });

  it('LAB-58: le mani spostate annullano la ripetizione; spostarle a riposo no', () => {
    const rep = (hand: number, after = hand): Point[][] => [
      ...still(body({ ...plank, hand }), 1),
      ...move({ ...plank, hand }, { shoulder: 0.18, z: 2, hand }, 1),
      ...move({ shoulder: 0.18, z: 2, hand: after }, { ...plank, hand: after }, 1),
      ...still(body({ ...plank, hand: after }), 1),
    ];
    expect(count(rep(0.25))).toBe(1);
    // 6 cm restano nel rumore ammesso, 10 cm con entrambe le mani no.
    expect(count(rep(0.25, 0.3))).toBe(1);
    expect(count(rep(0.25, 0.45))).toBe(0);
    expect(count([...rep(0.25), ...rep(0.45)])).toBe(2);
    // Basta una mano sola.
    const one = rep(0.25).map((f, i) =>
      i >= 2 * FPS ? f.map((p, j) => (j === 16 ? { ...p, x: p.x + 0.08 } : p)) : f,
    );
    expect(count(one)).toBe(0);
  });

  it('LAB-59: la taratura funziona con il rapporto', () => {
    const calibration = createCalibration(front.rest);
    pushups({ reps: 6 }).forEach((f, i) => {
      const m = measure(f, front, SIZE);
      if (!calibration.thresholds) calibration.push((i * 1000) / FPS, m.angle!, m.hip, m.hands);
    });
    const th = calibration.thresholds!;
    expect(calibration.reps).toBe(5);
    expect(th.lo).toBeGreaterThan(50);
    expect(th.hi).toBeLessThan(135);
    expect(count(pushups(), th)).toBe(5);
    // La taratura usa le mani: chi le sposta a ogni discesa non ottiene soglie.
    const moving = createCalibration(front.rest);
    pushups({ reps: 6 }).forEach((f, i) => {
      const m = measure(f, front, SIZE);
      const low = m.angle! < 80;
      moving.push((i * 1000) / FPS, m.angle!, m.hip, {
        ...m.hands!,
        at: m.hands!.at.map((v) => v + (low ? 200 : 0)),
      });
    });
    expect(moving.thresholds).toBeNull();
  });

  it('LAB-60: inquadratura, plausibilità e postura proprie di questa vista', () => {
    const frame = body(plank);
    expect(framing(frame, front, SIZE)).toBe(FRAMING_OK);
    expect(isPlausible(frame, front, SIZE)).toBe(true);
    // Con le anche "nel petto" la vista di lato direbbe scheletro assurdo, questa no.
    const chest = frame.map((p, i) =>
      i === 23 || i === 24 ? { ...frame[i - 12]!, y: frame[i - 12]!.y + 0.01 } : p,
    );
    expect(isPlausible(chest, front, SIZE)).toBe(true);
    expect(isPlausible(chest, exerciseById('flessioni'), SIZE)).toBe(false);
    const broken = (i: number, change: Partial<Point>) =>
      frame.map((p, j) => (j === i ? { ...p, ...change } : p));
    for (const bad of [broken(13, { x: 0 }), broken(16, { x: 1 }), broken(0, { x: 0 })]) {
      expect(isPlausible(bad, front, SIZE)).toBe(false);
      expect(measure(bad, front, SIZE).skip).toBe('scheletro');
      expect(framing(bad, front, SIZE)).toBe('Resta fermo, ti sto cercando.');
    }
    expect(isPlausible(broken(0, { x: 0, v: 0.2 }), front, SIZE)).toBe(true);
    const posture = [
      broken(11, { y: frame[11]!.y + 0.13 }),
      broken(15, { y: frame[15]!.y - 0.14 }),
      body({ ...plank, wrist: 0.8 }),
      body({ ...plank, yaw: 90 }),
    ];
    expect(posture.map((bad) => measure(bad, front, SIZE).skip)).toEqual(Array(4).fill('postura'));
    expect(framing(broken(16, { x: 1.2 }), front, SIZE)).toBe('Allontanati: non vedo le mani.');
    expect(framing(broken(12, { v: 0.2 }), front, SIZE)).toBe('Allontanati: non vedo le spalle.');
    expect(framing(body({ ...plank, z: 5 }), front, SIZE)).toBe('Avvicinati.');
    expect(framing(body({ ...plank, z: 3 }), front, SIZE)).toBe(FRAMING_OK);
    // Le gambe non servono.
    expect(measure(frame, front, SIZE).skip).toBeUndefined();
  });

  it('LAB-61: la vista di fronte esiste solo per le flessioni', () => {
    expect(front.front).toBe(true);
    expect(exerciseFor('flessioni', 'lato')).toBe(exerciseById('flessioni'));
    expect(exerciseFor('squat', 'fronte')).toBe(exerciseById('squat'));
    expect([format(75, true), format(105), format(99.6)]).toEqual(['0,75', '105°', '100°']);
  });
});

describe('avviso sulla posizione', () => {
  const seen = (yaw: number, z = 2, shoulder = top(0.25)) =>
    position(body({ shoulder, z, hand: 0.25, yaw }), SIZE);

  it('LAB-62: di fronte contro di lato, nei due sensi; in diagonale niente', () => {
    for (const z of [1.5, 2, 3]) {
      for (const shoulder of [top(0.25), 0.2]) {
        expect([z, shoulder, seen(0, z, shoulder)]).toEqual([z, shoulder, 'fronte']);
        expect([z, shoulder, seen(90, z, shoulder)]).toEqual([z, shoulder, 'lato']);
        expect([z, shoulder, seen(-90, z, shoulder)]).toEqual([z, shoulder, 'lato']);
        for (const yaw of [45, -45]) expect(seen(yaw, z, shoulder)).toBeNull();
      }
    }
    expect(mismatch('lato', 'fronte')).toBe('Sei di fronte, hai scelto Di lato.');
    expect(mismatch('fronte', 'lato')).toBe('Sei di lato, hai scelto Di fronte.');
    for (const [view, where] of [
      ['lato', 'lato'],
      ['fronte', 'fronte'],
      ['diagonale', 'fronte'],
      ['diagonale', 'lato'],
      ['lato', null],
      ['fronte', null],
    ] as const) {
      expect(mismatch(view, where)).toBe('');
    }
  });

  it('LAB-63: in piedi e senza spalle non dice niente di sbagliato', () => {
    const standing = body({
      shoulder: 1.45,
      z: 3,
      hand: 0.24,
      wrist: 0.85,
      upright: true,
      focal: 450,
    });
    expect(position(standing, SIZE)).toBeNull();
    // Stretto ma verticale: non è "di lato".
    const turned = body({
      shoulder: 1.45,
      z: 3,
      hand: 0.24,
      wrist: 0.85,
      upright: true,
      yaw: 80,
      focal: 450,
    });
    expect(position(turned, SIZE)).toBeNull();
    expect(position(null, SIZE)).toBeNull();
    const hidden = body(plank).map((p, i) => (i === 11 ? { ...p, v: 0.2 } : p));
    expect(position(hidden, SIZE)).toBeNull();
  });
});

describe('motivi degli scarti', () => {
  it('LAB-64: percentuali, parte più mancante, estremi filtrati e soglie', () => {
    const tally = createTally();
    const frames = [
      { angle: 140 },
      { angle: 140 },
      { angle: 300 },
      { angle: 40 },
      { angle: 40 },
      { angle: null, skip: 'nessuno' },
      { angle: null, skip: 'punti', missing: 'le mani' },
      { angle: null, skip: 'punti', missing: 'i piedi' },
      { angle: null, skip: 'punti', missing: 'le mani' },
      { angle: null, skip: 'scheletro' },
      { angle: null, skip: 'postura' },
      { angle: 500, skip: 'postura' },
    ] as const;
    frames.forEach((f, i) => tally.push(i * 50, f));
    expect(tally.result({ lo: 75, hi: 105 })).toEqual({
      used: 42,
      none: 8,
      hidden: 25,
      implausible: 8,
      posture: 17,
      part: 'le mani',
      min: 40,
      max: 140,
      lo: 75,
      hi: 105,
    });
    expect(createTally().result({ lo: 1, hi: 2 })).toEqual({
      used: 0,
      none: 0,
      hidden: 0,
      implausible: 0,
      posture: 0,
      lo: 1,
      hi: 2,
    });
  });

  it('LAB-65: dopo un buco il filtro riparte', () => {
    const tally = createTally();
    tally.push(0, { angle: 100 });
    tally.push(100, { angle: 100 });
    tally.push(2000, { angle: 40 });
    expect(tally.result({ lo: 1, hi: 2 }).min).toBe(40);
  });

  it('LAB-66: ogni fotogramma ha il suo motivo anche di lato', () => {
    const squat = exerciseById('squat');
    expect(measure(null, squat, SIZE).skip).toBe('nessuno');
    // Di fronte le caviglie non si vedono.
    expect(measure(body(plank), squat, SIZE)).toMatchObject({ skip: 'punti', missing: 'i piedi' });
    const flat = body({ ...plank, yaw: 90 }).map((p, i) =>
      i >= 25 && i <= 28 ? { ...p, v: 0.9 } : p,
    );
    expect(measure(flat, squat, SIZE)).toMatchObject({ visible: true, skip: 'postura' });
  });

  const series: Series = {
    at: '2026-12-23T20:00:00.000Z',
    exercise: 'flessioni',
    view: 'fronte',
    model: 'full',
    delegate: 'GPU',
    source: 'camera',
    counted: 5,
    real: 5,
    restarts: 0,
    visiblePct: 99,
    fps: 18,
    fpsWorst: 18,
    durationS: 14,
    reasons: {
      used: 90,
      none: 2,
      hidden: 5,
      implausible: 0,
      posture: 3,
      part: 'le mani',
      min: 38,
      max: 142,
      lo: 75,
      hi: 105,
    },
  };

  it('LAB-67: una riga in più nel testo da copiare', () => {
    expect(toText([series]).split('\n').at(-1)).toBe(
      '   Fotogrammi: usati 90%, nessuna persona 2%; punti non visibili 5% (le mani); ' +
        'scheletro 0%, postura 3%; segnale 0,38 – 1,42; soglie 0,75 e 1,05.',
    );
    const reasons = { used: 100, none: 0, hidden: 0, implausible: 0, posture: 0, lo: 150, hi: 160 };
    expect(describeReasons({ ...series, exercise: 'plank', view: 'lato', reasons })).toBe(
      'Fotogrammi: usati 100%, nessuna persona 0%; punti non visibili 0%; ' +
        'scheletro 0%, postura 0%; segnale assente; soglie 160°.',
    );
  });

  it('LAB-68: le serie di prima restano leggibili; totali separati per vista', () => {
    localStorage.clear();
    const { reasons, ...old } = series;
    void reasons;
    localStorage.setItem('coach-lab.serie', JSON.stringify([{ ...old, view: 'lato' }]));
    saveSeries(localStorage, series);
    const list = loadSeries(localStorage);
    expect(describeReasons(list[0]!)).toBe('');
    expect(toText(list).split('\n').filter(Boolean)).toHaveLength(6);
    expect(totals(list).map((t) => t.label)).toEqual([
      'Flessioni, di lato',
      'Flessioni, di fronte',
    ]);
  });
});

describe('GPU', () => {
  const made = (fail: Delegate[] = []) => {
    const log: string[] = [];
    const detector = createDetector((delegate: Delegate) => {
      log.push(delegate);
      if (fail.includes(delegate)) return Promise.reject(new Error(delegate));
      return Promise.resolve({ delegate, close: () => void log.push(`chiusa ${delegate}`) });
    });
    return { detector, log };
  };
  const broken = () => {
    throw new Error('persa');
  };

  it('LAB-69: la GPU si prova, se non parte si usa la CPU', async () => {
    const good = made();
    await good.detector.start('GPU');
    expect([good.detector.delegate, good.log]).toEqual(['GPU', ['GPU']]);
    const bad = made(['GPU']);
    await bad.detector.start('GPU');
    expect([bad.detector.delegate, bad.log]).toEqual(['CPU', ['GPU', 'CPU']]);
    await expect(made(['CPU']).detector.start('CPU')).rejects.toThrow('CPU');
  });

  it('LAB-70: un errore a metà serie passa alla CPU senza perdere il conteggio', async () => {
    const { detector, log } = made();
    await detector.start('GPU');
    const counter = createCounter(front.rest, front.thresholds);
    const frames = pushups();
    let failures = 0;
    for (const [i, frame] of frames.entries()) {
      const points = await detector.run(() => (i === 90 ? broken() : frame));
      if (!points) failures++;
      const m = measure(points, front, SIZE);
      counter.push((i * 1000) / FPS, m.angle, m.hip, m.hands);
    }
    expect([failures, counter.count, detector.delegate]).toEqual([1, 5, 'CPU']);
    expect(log).toEqual(['GPU', 'chiusa GPU', 'CPU']);
    // Con la CPU l'errore resta un errore.
    await expect(detector.run(broken)).rejects.toThrow('persa');
  });

  it('LAB-71: una GPU che non si chiude non blocca il ripiego', async () => {
    const detector = createDetector(() => Promise.resolve({ close: broken }));
    await detector.start('GPU');
    expect(await detector.run(broken)).toBeNull();
    expect(detector.delegate).toBe('CPU');
  });

  it('LAB-72: GPU come scelta iniziale; la scelta si ricorda', () => {
    localStorage.clear();
    expect(loadDelegate(localStorage)).toBe('GPU');
    saveDelegate(localStorage, 'CPU');
    expect(loadDelegate(localStorage)).toBe('CPU');
    saveDelegate(localStorage, 'GPU');
    expect(loadDelegate(localStorage)).toBe('GPU');
  });
});

describe('limiti esatti di fronte', () => {
  // 1024: le divisioni sono esatte, e i limiti anche.
  const BIG = { w: 1024, h: 1024 };
  /** Spalle larghe 200 px, mani 300 px sotto; `change` sposta i punti, in pixel su 1024. */
  function drawn(change: Record<number, [number, number, number?]> = {}, size = BIG): Point[] {
    const base: Record<number, [number, number, number?]> = {
      0: [500, 300],
      11: [400, 300],
      12: [600, 300],
      13: [400, 450],
      14: [600, 450],
      15: [400, 600],
      16: [600, 600],
      ...change,
    };
    return Array.from({ length: 33 }, (_, i) => {
      const [x, y, v] = base[i] ?? [0, 0, 0];
      return { x: x / size.w, y: y / size.h, v: v ?? 0.9 };
    });
  }
  const plausible = (change: Parameters<typeof drawn>[0]) => isPlausible(drawn(change), front, BIG);
  const skip = (change: Parameters<typeof drawn>[0]) => measure(drawn(change), front, BIG).skip;

  it('LAB-73: proporzioni ammesse di braccia e testa', () => {
    // Avambraccio e braccio fino a 1,8 larghezze (360 px).
    expect([plausible({ 15: [400, 810] }), plausible({ 15: [400, 811] })]).toEqual([true, false]);
    expect(plausible({ 13: [40, 300], 15: [40, 300] })).toBe(true);
    expect(plausible({ 13: [39, 300], 15: [39, 300] })).toBe(false);
    // Contano i punti visibili da 0,5 in su, tutti e due.
    expect(plausible({ 15: [400, 811, 0.5] })).toBe(false);
    expect(plausible({ 15: [400, 811, 0.49] })).toBe(true);
    // Testa fino a 1,5 larghezze (300 px) dalle spalle.
    expect([plausible({ 0: [500, 600] }), plausible({ 0: [500, 601] })]).toEqual([true, false]);
    expect(plausible({ 0: [500, 601, 0.5] })).toBe(false);
    expect(plausible({ 0: [500, 601, 0.49] })).toBe(true);
    // Spalle una sull'altra: nessuno scheletro.
    expect(plausible({ 12: [400, 300] })).toBe(false);
  });

  it('LAB-74: di lato quando le spalle sono meno di metà del braccio', () => {
    const arms = (length: number, v = 0.9): Parameters<typeof drawn>[0] => ({
      13: [400, 300 + length, v],
      14: [600, 300 + length, v],
      15: [400, 300 + length],
      16: [600, 300 + length],
    });
    expect([skip(arms(400)), skip(arms(401))]).toEqual(['scheletro', 'postura']);
    expect(skip(arms(401, 0.5))).toBe('postura');
    expect(skip(arms(401, 0.49))).toBeUndefined();
  });

  it('LAB-75: postura, mani in pixel e distanza', () => {
    expect([skip({ 11: [400, 415] }), skip({ 11: [400, 416] })]).toEqual([undefined, 'postura']);
    expect([skip({ 15: [400, 720] }), skip({ 15: [400, 721] })]).toEqual([undefined, 'postura']);
    const raised = (y: number) =>
      skip({ 13: [400, 280], 14: [600, 280], 15: [400, y], 16: [600, y] });
    expect([raised(260), raised(259)]).toEqual([undefined, 'postura']);
    const wide = { w: 2048, h: 1024 };
    expect(measure(drawn({}, wide), front, wide).hands).toEqual({
      at: [400, 600, 600, 600],
      scale: 200,
    });
    const narrow = (width: number) =>
      framing(
        drawn({
          0: [500, 300, 0],
          12: [400 + width, 300],
          13: [400, 350],
          14: [400 + width, 350],
          15: [400, 400],
          16: [400 + width, 400],
        }),
        front,
        BIG,
      );
    // Il 6% di 1024 px è 61,4.
    expect([narrow(62), narrow(61)]).toEqual([FRAMING_OK, 'Avvicinati.']);
  });

  it('LAB-76: le mani si controllano una per una, in ogni direzione', () => {
    const run = (hand: number, dx: number, dy: number) => {
      const counter = createCounter('alto', front.thresholds);
      const signal = [140, 140, 140, 40, 40, 40, 140, 140, 140];
      signal.forEach((value, i) => {
        const at = [400, 600, 600, 600];
        if (i >= 3) {
          at[hand * 2]! += dx;
          at[hand * 2 + 1]! += dy;
        }
        counter.push(i * 200, value, undefined, { at, scale: 200 });
      });
      return counter.count;
    };
    for (const hand of [0, 1]) {
      // 0,4 larghezze = 80 px sono ancora ammessi.
      expect([run(hand, 80, 0), run(hand, 0, -80), run(hand, 48, 64)]).toEqual([1, 1, 1]);
      expect([run(hand, 81, 0), run(hand, 0, -81), run(hand, 60, 60)]).toEqual([0, 0, 0]);
    }
  });

  it('LAB-77: la posizione vista, sui limiti', () => {
    const see = (change: Parameters<typeof drawn>[0]) => position(drawn(change), BIG);
    // Spalle 200 px: di fronte solo se più larghe del busto.
    const hips = (dx: number, dy: number): Parameters<typeof drawn>[0] => ({
      23: [500 + dx, 300 + dy],
      24: [500 + dx, 300 + dy],
    });
    expect([see(hips(0, 199)), see(hips(0, 200))]).toEqual(['fronte', null]);
    expect(see({ ...hips(0, 199), 11: [400, 300, 0.5] })).toBe('fronte');
    expect(see({ ...hips(0, 199), 12: [600, 300, 0.49] })).toBeNull();
    // Di lato: busto orizzontale o a 45°, spalle sotto lo 0,45 del busto.
    const narrow = (width: number, dx: number, dy: number) =>
      see({ 11: [500 - width / 2, 300], 12: [500 + width / 2, 300], ...hips(dx, dy) });
    expect([narrow(89, 200, 0), narrow(90, 200, 0)]).toEqual(['lato', null]);
    expect([narrow(50, 200, 200), narrow(50, 200, 201)]).toEqual(['lato', null]);
  });

  it('LAB-78: estremi a zero, parte più frequente, buco di un secondo esatto', () => {
    const tally = createTally();
    tally.push(0, { angle: null, skip: 'punti', missing: 'i piedi' });
    tally.push(10, { angle: null, skip: 'punti', missing: 'le mani' });
    tally.push(20, { angle: null, skip: 'punti', missing: 'le mani' });
    for (const [t, angle] of [
      [30, 0],
      [40, 0],
    ] as const)
      tally.push(t, { angle });
    tally.push(50, { angle: 500, skip: 'postura' });
    tally.push(60, { angle: 500, skip: 'postura' });
    expect(tally.result({ lo: 1, hi: 2 })).toMatchObject({ part: 'le mani', min: 0, max: 0 });
    const gap = createTally();
    gap.push(0, { angle: 100 });
    gap.push(1000, { angle: 40 });
    // Entro il secondo il filtro resta: con due valori vale la media.
    expect(gap.result({ lo: 1, hi: 2 }).min).toBe(70);
    // Lontano dal primo istante il filtro resta, e un minimo di zero non si perde.
    const late = createTally();
    [0, 0, 200, 200].forEach((angle, i) => late.push(5000 + i * 100, { angle }));
    expect(late.result({ lo: 1, hi: 2 })).toMatchObject({ min: 0, max: 200 });
    const two = createTally();
    two.push(5000, { angle: 100 });
    two.push(5100, { angle: 40 });
    expect(two.result({ lo: 1, hi: 2 }).min).toBe(70);
  });
});

describe('contesto WebGL perso', () => {
  it('LAB-82: senza errori ma senza contesto si passa alla CPU, col conteggio di prima', async () => {
    let lost = false;
    const log: Delegate[] = [];
    const detector = createDetector((delegate: Delegate) => {
      log.push(delegate);
      return Promise.resolve({ close: () => {}, lost: () => delegate === 'GPU' && lost });
    });
    await detector.start('GPU');
    const counter = createCounter(front.rest, front.thresholds);
    let empty = 0;
    for (const [i, frame] of pushups().entries()) {
      if (i === 90) lost = true;
      // MediaPipe senza contesto non lancia: restituisce un fotogramma vuoto.
      const points = await detector.run(() => (detector.delegate === 'GPU' && lost ? [] : frame));
      if (!points) empty++;
      const m = measure(points, front, SIZE);
      counter.push((i * 1000) / FPS, m.angle, m.hip, m.hands);
    }
    expect([empty, counter.count, detector.delegate]).toEqual([1, 5, 'CPU']);
    expect(log).toEqual(['GPU', 'CPU']);
  });
});
