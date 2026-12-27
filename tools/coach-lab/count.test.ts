import { describe, expect, it } from 'vitest';
import { lerpPose, poseAt, skeleton } from '../../src/animation';
import { CATALOG } from '../../src/content';
import type { Pose } from '../../src/domain/model/types';
import {
  calibrate,
  createAnnouncer,
  createCalibration,
  createCounter,
  createGate,
  createHold,
  createSteady,
  createWatchdog,
  stats,
} from '../../src/domain/coach/count';
import {
  angle,
  EXERCISES,
  exerciseById,
  framing,
  FRAMING_OK,
  measure,
  plausible,
  type Exercise,
  type Point,
} from '../../src/domain/coach/pose';

const SIZE = { w: 400, h: 400 };

/** I 33 punti dalla figura dell'app: lato vicino = sinistro, più visibile. */
function frameOf(pose: Pose): Point[] {
  const s = skeleton(pose);
  const at = ([x, y]: readonly [number, number], v: number): Point => ({
    x: (x + 200) / 400,
    y: 1 - (y + 60) / 400,
    v,
  });
  const points: Point[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0 }));
  points[0] = at(s.headC, 0.95);
  const pairs = [
    [11, s.shoulder, s.shoulder],
    [13, s.elbowN, s.elbowF],
    [15, s.wristN, s.wristF],
    [23, s.hip, s.hip],
    [25, s.kneeN, s.kneeF],
    [27, s.ankleN, s.ankleF],
  ] as const;
  for (const [i, near, far] of pairs) {
    points[i] = at(near, 0.95);
    points[i + 1] = at(far, 0.6);
  }
  return points;
}

const CLIPS = {
  squat: 'squat',
  flessioni: 'flessioni',
  ponte: 'ponte-glutei',
  affondi: 'affondi',
  plank: 'plank',
} as const;
const clipOf = (exercise: Exercise) => CATALOG.exercises[CLIPS[exercise.id]]!.animation;

const FPS = 20;
/** Fotogrammi di `cycles` cicli dell'animazione, ciascuno di `seconds`. */
function sequence(exercise: Exercise, cycles: number, seconds: number): Point[][] {
  const frames = Math.round(cycles * seconds * FPS);
  return Array.from({ length: frames + 1 }, (_, i) =>
    frameOf(poseAt(clipOf(exercise), i / FPS / seconds).pose),
  );
}

function count(exercise: Exercise, frames: (Point[] | null)[], thresholds = exercise.thresholds) {
  const counter = createCounter(exercise.rest, thresholds);
  frames.forEach((f, i) => {
    const m = measure(f, exercise, SIZE);
    counter.push((i * 1000) / FPS, m.angle, m.hip);
  });
  return counter.count;
}

const squat = exerciseById('squat');
const reps = EXERCISES.filter((e) => e.id !== 'plank');
/** Ripetizioni per ciclo dell'animazione (gli affondi: una per gamba). */
const perCycle = (e: Exercise) => clipOf(e).repsPerCycle;

/** Serie di angoli: `values` uno ogni `step` millisecondi. */
function feed(
  values: (number | null)[],
  step = 200,
  rest: 'alto' | 'basso' = 'alto',
  thresholds = { lo: 110, hi: 155 },
) {
  const counter = createCounter(rest, thresholds);
  const events = values.flatMap((v, i) => (counter.push(i * step, v) ? [i] : []));
  return { count: counter.count, events };
}
const UP = [170, 170, 170];
const DOWN = [90, 90, 90];

describe('conteggio sulle animazioni dell’app', () => {
  it.each(reps)('LAB-01: $name, 5 cicli a ritmo normale', (e) => {
    expect(count(e, sequence(e, 5, 3))).toBe(5 * perCycle(e));
  });

  it.each(reps)('LAB-02: $name, serie lenta e serie veloce', (e) => {
    expect(count(e, sequence(e, 3, 9))).toBe(3 * perCycle(e));
    expect(count(e, sequence(e, 5, 1.6 * perCycle(e)))).toBe(5 * perCycle(e));
  });

  it('LAB-03: le pause in basso e in alto non aggiungono ripetizioni', () => {
    const cycle = sequence(squat, 1, 3);
    const paused = cycle.flatMap((f, i) =>
      i % 30 === 0 ? Array.from({ length: 100 }, () => f) : [f],
    );
    expect(count(squat, [...paused, ...paused])).toBe(2);
  });

  it.each(reps)('LAB-04: $name a metà non conta', (e) => {
    const clip = clipOf(e);
    const [a, b] = clip.cycle.map((step) => clip.poses[step.pose]!);
    const half = Array.from({ length: 200 }, (_, i) =>
      frameOf(lerpPose(a!, b!, 0.3 * Math.sin((Math.PI * (i % 40)) / 40))),
    );
    expect([e.id, count(e, half)]).toEqual([e.id, 0]);
  });

  it('LAB-05: con rumore sui punti il conteggio non cambia', () => {
    let seed = 1;
    const noise = () => ((seed = (seed * 48271) % 2147483647) / 2147483647 - 0.5) * 0.02;
    for (const e of reps) {
      const noisy = sequence(e, 5, 3).map((f) =>
        f.map((p) => ({ ...p, x: p.x + noise(), y: p.y + noise() })),
      );
      expect([e.id, count(e, noisy)]).toEqual([e.id, 5 * perCycle(e)]);
    }
  });

  it('LAB-06: senza i punti necessari non conta', () => {
    const hidden = sequence(squat, 5, 3).map((f) =>
      f.map((p, i) => (i === 25 || i === 26 ? { ...p, v: 0.2 } : p)),
    );
    expect(count(squat, hidden)).toBe(0);
    const outside = sequence(squat, 5, 3).map((f) => f.map((p) => ({ ...p, y: p.y + 0.3 })));
    expect(count(squat, outside)).toBe(0);
  });

  it('LAB-07: un busto nella posizione sbagliata non conta', () => {
    // Stesso movimento delle gambe, con la figura ruotata di 90°.
    const lying = sequence(squat, 3, 3).map((f) => f.map((p) => ({ ...p, x: p.y, y: p.x })));
    expect(count(squat, lying)).toBe(0);
    const pushups = exerciseById('flessioni');
    const standing = sequence(pushups, 3, 3).map((f) => f.map((p) => ({ ...p, x: p.y, y: p.x })));
    expect(count(pushups, standing)).toBe(0);
  });
});

describe('macchina a stati', () => {
  it('LAB-08: conta al ritorno a riposo, con due soglie', () => {
    expect(feed([...UP, ...DOWN, ...UP])).toEqual({ count: 1, events: [7] });
    // Oscillare attorno a una sola soglia non conta.
    expect(feed([...UP, ...DOWN, 140, 150, 130, 150, 140]).count).toBe(0);
    expect(feed([...UP, 120, 115, 120, ...UP]).count).toBe(0);
    // Le soglie stesse non bastano.
    expect(feed([...UP, 110, 110, 110, ...UP]).count).toBe(0);
    expect(feed([...UP, ...DOWN, 155, 155, 155]).count).toBe(0);
  });

  it('LAB-09: serve partire dal riposo', () => {
    expect(feed([...DOWN, ...UP]).count).toBe(0);
    const bridge = { lo: 140, hi: 160 };
    expect(feed([...UP, ...DOWN], 200, 'basso', bridge).count).toBe(0);
    expect(feed([...DOWN, ...UP, ...DOWN], 200, 'basso', bridge).count).toBe(1);
  });

  it('LAB-10: un salto di un solo fotogramma non conta', () => {
    expect(feed([...UP, 40, ...UP]).count).toBe(0);
  });

  it('LAB-11: una ripetizione più breve di mezzo secondo non conta', () => {
    const rep = [170, 170, 90, 90, 170, 170];
    expect(feed(rep, 100).count).toBe(0);
    // Dall'ultimo riposo (indice 2 per la mediana) al ritorno passano 3 passi.
    expect(feed(rep, 166).count).toBe(0);
    expect(feed(rep, 167).count).toBe(1);
  });

  it('LAB-12: i punti persi a lungo annullano la ripetizione iniziata', () => {
    const rep = (gap: number) => [...UP, ...DOWN, ...Array<null>(gap).fill(null), ...UP];
    expect(feed(rep(4)).count).toBe(1);
    expect(feed(rep(5)).count).toBe(0);
  });
});

describe('plank', () => {
  const plank = exerciseById('plank');
  const good = frameOf(clipOf(plank).poses['exhale']!);
  const measured = (frame: Point[]) => measure(frame, plank, SIZE);

  function hold(parts: [number, Point[] | null][]) {
    const timer = createHold(plank.thresholds.hi);
    let t = 0;
    let beeps = 0;
    for (const [seconds, frame] of parts) {
      for (let i = 0; i < seconds * FPS; i++, t += 1000 / FPS) {
        const m = measure(frame, plank, SIZE);
        if (timer.push(t, m.angle, m.supported)) beeps++;
      }
    }
    return { seconds: timer.seconds, beeps };
  }

  it('LAB-13: la posa dell’animazione è in linea e appoggiata', () => {
    for (const frame of sequence(plank, 2, 4)) {
      expect(measured(frame).supported).toBe(true);
      expect(measured(frame).angle).toBeGreaterThan(plank.thresholds.hi);
    }
    expect(hold([[30.1, good]])).toEqual({ seconds: 30, beeps: 30 });
  });

  it('LAB-14: il tempo si ferma quando la posizione si interrompe', () => {
    // Bacino in alto: la linea si spezza.
    const bent = good.map((p, i) => (i === 23 || i === 24 ? { ...p, y: p.y - 0.12 } : p));
    // Sdraiato: spalle all'altezza dei gomiti.
    const flat = good.map((p, i) =>
      i === 13 || i === 14 ? { ...p, x: good[11]!.x + 0.07, y: good[11]!.y + 0.01 } : p,
    );
    for (const broken of [bent, flat, null]) {
      expect(
        hold([
          [10.1, good],
          [5, broken],
          [10.1, good],
        ]).seconds,
      ).toBe(20);
    }
  });

  it('LAB-15: un buco nelle analisi non aggiunge tempo', () => {
    const timer = createHold(160);
    for (const t of [0, 500, 1000, 5000, 5500]) timer.push(t, 175, true);
    expect(timer.seconds).toBe(1);
  });
});

describe('taratura', () => {
  it('LAB-16: soglie al 65% e al 30% dell’escursione, per tutti gli esercizi', () => {
    for (const e of reps) {
      const frames = sequence(e, 5, 3);
      const angles = frames.map((f) => measure(f, e, SIZE).angle!);
      const th = calibrate(e.rest, angles)!;
      expect(th.lo).toBeLessThan(th.hi);
      expect([e.id, count(e, frames, th)]).toEqual([e.id, 5 * perCycle(e)]);
    }
    const ramp = Array.from({ length: 101 }, (_, i) => 80 + i);
    const wave = [...Array<number>(20).fill(80), ...ramp, ...Array<number>(20).fill(180)];
    expect(calibrate('alto', wave)).toEqual({ lo: 115, hi: 150 });
    expect(calibrate('basso', wave)).toEqual({ lo: 110, hi: 145 });
  });

  it('LAB-17: un movimento troppo piccolo non cambia le soglie', () => {
    const small = Array.from({ length: 50 }, (_, i) => 150 + (i % 2) * 29);
    expect(calibrate('alto', [...small, ...small].sort())).toBeNull();
    expect(calibrate('alto', [80, 180])).toBeNull();
    expect(calibrate('alto', [])).toBeNull();
    const enough = [...Array<number>(20).fill(150), ...Array<number>(20).fill(180)];
    expect(calibrate('alto', enough)).toEqual({ lo: 161, hi: 171 });
  });
});

describe('rilevamento, inquadratura e misure', () => {
  const standing = frameOf(clipOf(squat).poses['up']!);
  const move = (indices: number[], change: Partial<Point>) =>
    standing.map((p, i) => (indices.includes(i) ? { ...p, ...change } : p));

  it('LAB-18: ogni posa dell’app è plausibile; uno scheletro assurdo no', () => {
    for (const e of EXERCISES) {
      for (const f of sequence(e, 1, 3)) expect([e.id, plausible(f, SIZE)]).toEqual([e.id, true]);
    }
    // Testa ai piedi, coscia enorme, busto nullo.
    expect(plausible(move([0], standing[27]!), SIZE)).toBe(false);
    expect(plausible(move([25, 26], { x: 3 }), SIZE)).toBe(false);
    expect(plausible(move([23, 24], standing[11]!), SIZE)).toBe(false);
    expect(measure(move([0], standing[27]!), squat, SIZE)).toMatchObject({
      visible: true,
      angle: null,
    });
    // Un arto che non si vede non dice nulla.
    expect(plausible(move([13, 14], { x: 3, v: 0.1 }), SIZE)).toBe(true);
  });

  it('LAB-19: riavvio dopo 1 s di scheletro non plausibile', () => {
    const watchdog = createWatchdog();
    expect([0, 500, 999].map((t) => watchdog(t, true))).toEqual([false, false, false]);
    expect(watchdog(1000, true)).toBe(true);
    expect(watchdog(1100, true)).toBe(false);
    expect(watchdog(1500, false)).toBe(false);
    expect(watchdog(2200, true)).toBe(false);
    expect(watchdog(3200, true)).toBe(true);
  });

  it('LAB-20: che cosa dire prima di partire', () => {
    expect(framing(standing, squat, SIZE)).toBe(FRAMING_OK);
    expect(framing(null, squat, SIZE)).toBe('Non ti vedo');
    expect(framing(move([27, 28], { v: 0.2 }), squat, SIZE)).toBe('Allontanati: non vedo i piedi.');
    expect(framing(move([27, 28], { y: 1.1 }), squat, SIZE)).toBe('Allontanati: non vedo i piedi.');
    const far = standing.map((p) => ({ ...p, x: 0.5 + p.x / 10, y: 0.5 + p.y / 10 }));
    expect(framing(far, squat, SIZE)).toBe('Avvicinati.');
  });

  it('LAB-21: si parte dopo 2 s di fila', () => {
    const gate = createGate();
    expect([gate(0, true), gate(1999, true)]).toEqual([false, false]);
    expect(gate(2000, false)).toBe(false);
    expect([gate(3000, true), gate(4999, true), gate(5000, true)]).toEqual([false, false, true]);
  });

  it('LAB-22: l’angolo usa le proporzioni dell’immagine e il lato più visibile', () => {
    const p = (x: number, y: number) => ({ x, y, v: 1 });
    expect(angle(p(0, 0.5), p(0.5, 0.5), p(0.75, 1), { w: 200, h: 100 })).toBeCloseTo(135);
    const bentRight = standing.map((q, i) => {
      if (i === 26) return { ...q, x: q.x + 0.1, v: 1 };
      return i % 2 === 0 && i > 0 ? { ...q, v: 1 } : q;
    });
    expect(measure(bentRight, squat, SIZE).angle).toBeLessThan(150);
    expect(measure(standing, squat, SIZE).angle).toBeGreaterThan(165);
  });

  it('LAB-23: fotogrammi visibili, analisi al secondo e peggior minuto', () => {
    const fast = Array.from({ length: 1200 }, (_, i) => i * 50);
    const slow = Array.from({ length: 300 }, (_, i) => 60_000 + i * 200);
    expect(stats(0, 120_000, [...fast, ...slow], 750)).toEqual({
      visiblePct: 50,
      fps: 12.5,
      fpsWorst: 5,
      durationS: 120,
    });
    // Un ultimo pezzo di meno di 10 s non conta come minuto.
    expect(
      stats(
        1000,
        66_000,
        fast.map((t) => t + 1000),
        1200,
      ).fpsWorst,
    ).toBe(20);
    expect(stats(0, 5000, [0, 1000], 2)).toEqual({
      visiblePct: 100,
      fps: 0.4,
      fpsWorst: 0.4,
      durationS: 5,
    });
    expect(stats(0, 0, [], 0)).toEqual({ visiblePct: 0, fps: 0, fpsWorst: 0, durationS: 0 });
  });
});

describe('limiti esatti', () => {
  it('LAB-30: soglie, durata minima e mediana', () => {
    // Le soglie stesse non sono né riposo né posizione attiva.
    expect(feed([155, 155, 155, ...DOWN, ...UP], 200).events).toEqual([]);
    const th = { lo: 110, hi: 155 };
    expect(feed([...UP, 110, 110, 110, ...UP], 200, 'alto', th).count).toBe(0);
    const rising = { lo: 140, hi: 160 };
    expect(feed([140, 140, 140, ...UP, 100, 100], 200, 'basso', rising).count).toBe(0);
    expect(feed([100, 100, 160, 160, 160, 100, 100], 200, 'basso', rising).count).toBe(0);
    // Due soli valori: si usa la media (dopo una perdita il filtro riparte).
    expect(feed([170, 100, 90, ...UP], 300).count).toBe(1);
    expect(feed([170, 60, 170, 170], 300).count).toBe(0);
    expect(feed([100, 180, 100, 100, ...UP], 300).count).toBe(0);
    // Esattamente mezzo secondo basta.
    const last = (end: number) => {
      const counter = createCounter('alto', th);
      const times = [0, 50, 100, 200, 300, end];
      [170, 170, 90, 90, 170, 170].forEach((v, i) => counter.push(times[i]!, v));
      return counter.count;
    };
    expect([last(599), last(600)]).toEqual([0, 1]);
  });

  it('LAB-31: valori iniziali degli esercizi', () => {
    expect(EXERCISES.map((e) => [e.id, e.thresholds.lo, e.thresholds.hi])).toEqual([
      ['squat', 110, 155],
      ['flessioni', 100, 150],
      ['ponte', 140, 160],
      ['affondi', 110, 155],
      ['plank', 150, 160],
    ]);
    expect(exerciseById('altro').id).toBe('squat');
  });

  const stand = frameOf(clipOf(squat).poses['up']!);
  const change = (indices: number[], edit: (p: Point) => Partial<Point>) =>
    stand.map((p, i) => (indices.includes(i) ? { ...p, ...edit(p) } : p));
  /** Persona disegnata con i soli punti dati: [indice, x, y], in pixel su 1000×1000. */
  const big = { w: 1000, h: 1000 };
  function drawn(points: [number, number, number][], v = 0.9): Point[] {
    const frame: Point[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0 }));
    for (const [i, x, y] of points)
      frame[i] = frame[i + (i ? 1 : 0)] = { x: x / 1000, y: y / 1000, v };
    return frame;
  }
  /** Busto di 200 px inclinato di `lean` gradi sull'orizzontale, gambe in giù. */
  const leaning = (lean: number) => {
    const [dx, dy] = [
      200 * Math.cos((lean * Math.PI) / 180),
      200 * Math.sin((lean * Math.PI) / 180),
    ];
    return drawn([
      [11, 500 + dx, 500 - dy],
      [13, 500 + dx, 600 - dy],
      [15, 500 + dx, 700 - dy],
      [23, 500, 500],
      [25, 500, 700],
      [27, 500, 900],
    ]);
  };

  it('LAB-32: inclinazione del busto richiesta', () => {
    const usable = (id: string, lean: number) =>
      measure(leaning(lean), exerciseById(id), big).angle !== null;
    expect([usable('squat', 29), usable('squat', 31)]).toEqual([false, true]);
    expect([usable('flessioni', 49), usable('flessioni', 51)]).toEqual([true, false]);
    // Limiti esatti: 30° con un triangolo 30-60-90 non è rappresentabile, 0° e 90° sì.
    expect([usable('squat', 90), usable('flessioni', 0)]).toEqual([true, true]);
  });

  it('LAB-33: visibilità minima e bordi dell’immagine', () => {
    const visible = (frame: Point[]) => measure(frame, squat, SIZE).visible;
    const knees = [25, 26];
    expect(visible(change(knees, () => ({ v: 0.5 })))).toBe(true);
    expect(visible(change(knees, () => ({ v: 0.49 })))).toBe(false);
    for (const edge of [{ x: 0 }, { x: 1 }, { y: 0 }, { y: 1 }]) {
      expect([edge, visible(change([27, 28], () => edge))]).toEqual([edge, true]);
    }
    expect(
      framing(
        change(knees, () => ({ v: 0.5 })),
        squat,
        SIZE,
      ),
    ).toBe(FRAMING_OK);
  });

  it('LAB-34: a parità di visibilità vale il lato sinistro', () => {
    const straight = stand.map((p) => ({ ...p, v: p.v && 0.9 }));
    const bent = straight.map((p, i) => (i === 25 ? { ...p, x: p.x + 0.1 } : p));
    expect(measure(bent, squat, SIZE).angle).toBeLessThan(150);
  });

  it('LAB-35: proporzioni ammesse dello scheletro', () => {
    const body = (nose: number, knee: number, ankle = 700 + knee, v = 0.9) =>
      drawn(
        [
          [0, 500, 300 - nose],
          [11, 500, 300],
          [23, 500, 500],
          [25, 500, 500 + knee],
          [27, 500, ankle],
        ],
        v,
      );
    // Busto 200: coscia fino a 360, testa fino a 220.
    expect(plausible(body(100, 359), big)).toBe(true);
    expect(plausible(body(100, 361), big)).toBe(false);
    expect(plausible(body(219, 200, 900), big)).toBe(true);
    expect(plausible(body(221, 200, 900), big)).toBe(false);
    // Testa alla stessa distanza da spalle e caviglie: ancora plausibile.
    const near = drawn([
      [0, 500, 375],
      [11, 500, 250],
      [23, 500, 500],
      [27, 500, 500],
    ]);
    expect(plausible(near, big)).toBe(true);
    const nearer = near.map((p, i) => (i === 27 || i === 28 ? { ...p, y: 0.49 } : p));
    expect(plausible(nearer, big)).toBe(false);
    // Caviglie non visibili: non dicono niente. Sul limite di visibilità contano.
    const dim = (v: number) => nearer.map((p, i) => (i === 27 || i === 28 ? { ...p, v } : p));
    expect(plausible(dim(0.49), big)).toBe(true);
    expect(plausible(dim(0.5), big)).toBe(false);
    expect(plausible(body(100, 361, 1061, 0.5), big)).toBe(false);
    const hiddenHead = body(100, 200).map((p, i) => (i === 0 ? { ...p, y: 1.4, v: 0.49 } : p));
    expect(plausible(hiddenHead, big)).toBe(true);
    expect(
      plausible(
        hiddenHead.map((p, i) => (i === 0 ? { ...p, v: 0.5 } : p)),
        big,
      ),
    ).toBe(false);
  });

  it('LAB-36: plank appoggiato solo con le spalle ben sopra i gomiti', () => {
    const plank = exerciseById('plank');
    // Braccio di 100 px: servono più di 50 px di dislivello.
    const at = (drop: number) =>
      measure(
        drawn([
          [11, 300, 500],
          [13, 300 + Math.sqrt(100 ** 2 - drop ** 2), 500 + drop],
          [23, 500, 500],
          [27, 800, 500],
        ]),
        plank,
        big,
      ).supported;
    expect([at(45), at(55), at(-80)]).toEqual([false, true, false]);
  });

  it('LAB-37: lontano sotto il 20% dell’immagine', () => {
    const size = (extent: number) =>
      framing(
        drawn([
          [11, 500, 500],
          [23, 500, 500 + extent * 0.35],
          [25, 500, 500 + extent * 0.7],
          [27, 500, 500 + extent],
        ]),
        squat,
        big,
      );
    expect([size(190), size(210)]).toEqual(['Avvicinati.', FRAMING_OK]);
  });

  it('LAB-38: plank sulla linea minima e buco di mezzo secondo', () => {
    const exact = createHold(160);
    for (const t of [0, 500, 1000]) exact.push(t, 160, true);
    expect(exact.seconds).toBe(1);
    const gap = createHold(160);
    for (const t of [0, 501, 1002, 1502, 2002]) gap.push(t, 175, true);
    expect(gap.seconds).toBe(1);
    // Una linea spezzata resta nel filtro: serve più di un fotogramma buono per ripartire.
    const bent = createHold(160);
    [175, 100, 100, 175, 175].forEach((a, i) => bent.push(i * 500, a, true));
    expect(bent.seconds).toBe(0);
  });

  it('LAB-39: taratura con pochi valori e arrotondamenti', () => {
    const half = (lo: number, hi: number, n: number) => [
      ...Array<number>(n).fill(lo),
      ...Array<number>(n).fill(hi),
    ];
    expect(calibrate('alto', half(80, 180, 5))).not.toBeNull();
    expect(calibrate('alto', half(80, 180, 5).slice(1))).toBeNull();
    expect(calibrate('alto', half(150, 180, 10))).not.toBeNull();
    expect(calibrate('alto', half(150, 179, 10))).toBeNull();
    // Gli angoli assurdi, se meno del 10% per parte, non spostano le soglie.
    const tails = (n: number) => [
      ...Array<number>(n).fill(10),
      ...half(80, 180, 50 - n),
      ...Array<number>(n).fill(250),
    ];
    expect(calibrate('alto', tails(9))).toEqual({ lo: 115, hi: 150 });
    expect(calibrate('alto', tails(14))!.lo).toBeLessThan(110);
    // Si arrotonda al grado più vicino.
    expect(calibrate('alto', half(80, 181, 10))).toEqual({ lo: 115, hi: 151 });
    expect(calibrate('basso', half(80, 182, 10))).toEqual({ lo: 111, hi: 146 });
  });

  it('LAB-40: minuti e arrotondamenti delle misure', () => {
    const every = (step: number, from: number, to: number) =>
      Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + i * step);
    // Secondo minuto di 10 s esatti, più lento: conta.
    const times = [...every(100, 0, 60_000), ...every(500, 60_000, 70_000), 70_000];
    expect(stats(0, 70_000, times, times.length).fpsWorst).toBe(2.1);
    // Primo minuto lento, con un'analisi esattamente al confine: vale per il secondo.
    const second = [...every(1000, 0, 60_000), ...every(100, 60_000, 120_000)];
    expect(stats(0, 120_000, second, 0).fpsWorst).toBe(1);
    expect(stats(0, 80_000, [...every(100, 0, 60_000), 79_000], 0).fpsWorst).toBe(0.1);
    expect(stats(0, 2600, [0, 1, 2], 2)).toMatchObject({ visiblePct: 67, fps: 1.2, durationS: 3 });
  });
});

describe('taratura in diretta', () => {
  const bridge = exerciseById('ponte');
  const anglesOf = (e: Exercise, cycles: number) =>
    sequence(e, cycles, 3).map((f) => measure(f, e, SIZE).angle!);
  /** Spinge gli angoli finché la taratura dice di aver finito. */
  function run(e: Exercise, angles: number[]) {
    const calibration = createCalibration(e.rest);
    const end = angles.findIndex((a, i) => calibration.push((i * 1000) / FPS, a));
    return { calibration, end };
  }
  /** Alzarsi dopo il ponte: l'anca si chiude ben sotto l'angolo di riposo. */
  const gettingUp = Array.from({ length: 60 }, (_, i) => Math.max(50, 128 - i * 4));
  const five = (e: Exercise, th: { lo: number; hi: number }) => count(e, sequence(e, 5, 3), th);

  it('LAB-42: finisce da sola a 5 ripetizioni, l’alzata non entra', () => {
    const good = anglesOf(bridge, 5);
    const all = [...good, ...gettingUp];
    const { calibration, end } = run(bridge, all);
    expect(end).toBeGreaterThan(0);
    expect(end).toBeLessThan(good.length);
    expect(calibration.reps).toBe(5);
    expect(five(bridge, calibration.thresholds!)).toBe(5);
    // La stessa serie intera, alzata compresa, darebbe soglie che non contano 5.
    const th = calibrate('basso', all)!;
    expect(five(bridge, th)).not.toBe(5);
  });

  it('LAB-43: con una sola ripetizione, o quattro, non si salva', () => {
    for (const cycles of [1, 4]) {
      const squat = exerciseById('squat');
      const { calibration, end } = run(squat, anglesOf(squat, cycles));
      expect([end, calibration.reps, calibration.thresholds]).toEqual([-1, cycles, null]);
    }
    const { calibration } = run(bridge, [...anglesOf(bridge, 3), ...gettingUp]);
    expect(calibration.thresholds).toBeNull();
  });

  it('LAB-44: una taratura buona salva soglie che ricontano 5, per tutti gli esercizi', () => {
    for (const e of reps) {
      const { calibration } = run(e, anglesOf(e, 6));
      expect([e.id, calibration.reps, five(e, calibration.thresholds!)]).toEqual([
        e.id,
        5,
        5 * perCycle(e),
      ]);
    }
  });
});

describe('bacino in fondo allo squat', () => {
  const squat = exerciseById('squat');
  /** `[angolo, altezza del bacino]` ogni 100 ms; busto di 100 px. */
  function run(samples: [number, number][], torso = 100) {
    const counter = createCounter('alto', squat.thresholds);
    samples.forEach(([angle, y], i) => counter.push(i * 100, angle, { y, torso }));
    return counter.count;
  }
  const many = (angle: number, y: number, n = 4): [number, number][] =>
    Array.from({ length: n }, () => [angle, y]);
  const up = many(175, 200);
  const down = many(80, 300);

  it('LAB-45: la gamba sbagliata in fondo non raddoppia la ripetizione', () => {
    expect(run([...up, ...down, ...up])).toBe(1);
    expect(run([...up, ...down, ...many(170, 298, 3), ...down, ...up])).toBe(1);
    // Senza il bacino lo stesso salto varrebbe due.
    expect(feed([...UP, ...DOWN, 170, 170, 170, ...DOWN, ...UP]).count).toBe(2);
  });

  it('LAB-46: basta risalire del 60%; una discesa minima non si controlla', () => {
    expect(run([...up, ...down, ...many(175, 239)])).toBe(1);
    expect(run([...up, ...down, ...many(175, 241)])).toBe(0);
    // Discesa di 15 px su un busto di 100: vale solo l'angolo.
    expect(run([...up, ...many(80, 215), ...many(175, 215)])).toBe(1);
    expect(run([...up, ...many(80, 216), ...many(175, 216)])).toBe(0);
    // Ogni ripetizione riparte dal proprio riposo: spostarsi di poco non blocca.
    const moved = [...up, ...down, ...many(175, 230), ...many(80, 330), ...many(175, 230)];
    expect(run(moved)).toBe(2);
  });

  it('LAB-47: il bacino serve solo a squat e affondi', () => {
    for (const e of EXERCISES) {
      const m = measure(sequence(e, 1, 3)[0]!, e, SIZE);
      expect([e.id, !!m.hip]).toEqual([e.id, e.id === 'squat' || e.id === 'affondi']);
    }
    const m = measure(frameOf(clipOf(squat).poses['up']!), squat, SIZE);
    expect(m.hip!.torso).toBeCloseTo(52);
  });
});

describe('messaggi', () => {
  const squat = exerciseById('squat');
  const standing = frameOf(clipOf(squat).poses['up']!);
  const hide = (frame: Point[], indices: number[]) =>
    frame.map((p, i) => (indices.includes(i) ? { ...p, v: 0.1 } : p));

  it('LAB-48: con la persona rilevata dice che cosa manca', () => {
    const say = (indices: number[], e = squat) => framing(hide(standing, indices), e, SIZE);
    expect(say([27, 28, 25, 26])).toBe('Allontanati: non vedo i piedi.');
    expect(say([25, 26])).toBe('Allontanati: non vedo le ginocchia.');
    expect(say([23, 24])).toBe('Allontanati: non vedo il bacino.');
    expect(say([11, 12])).toBe('Allontanati: non vedo le spalle.');
    expect(say([15, 16], exerciseById('flessioni'))).toBe('Allontanati: non vedo le mani.');
    expect(say([13, 14], exerciseById('flessioni'))).toBe('Allontanati: non vedo i gomiti.');
    // Le mani non servono allo squat.
    expect(say([15, 16])).toBe(FRAMING_OK);
    const stuck = standing.map((p, i) => (i === 0 ? { ...p, ...standing[27]!, v: 1 } : p));
    expect(framing(stuck, squat, SIZE)).toBe('Resta fermo, ti sto cercando.');
    expect(framing(null, squat, SIZE)).toBe('Non ti vedo');
  });

  it('LAB-49: il messaggio cambia solo se il nuovo dura', () => {
    const steady = createSteady();
    expect(steady(0, 'a')).toBe('a');
    expect([steady(100, 'b'), steady(799, 'b')]).toEqual(['a', 'a']);
    expect(steady(800, 'b')).toBe('b');
    expect([steady(900, 'a'), steady(1000, 'b'), steady(2000, 'a')]).toEqual(['b', 'b', 'b']);
  });

  it('LAB-50: si dice solo se cambia, al massimo ogni 3 s', () => {
    const announce = createAnnouncer();
    expect(announce(0, 'a')).toBe('a');
    expect([announce(100, 'b'), announce(2999, 'b')]).toEqual([null, null]);
    expect(announce(3000, 'b')).toBe('b');
    expect(announce(9000, 'b')).toBeNull();
  });
});
