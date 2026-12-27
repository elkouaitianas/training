// L'interfaccia unica del Coach (T-934), con sequenze costruite.
import { describe, expect, it } from 'vitest';
import { BRIDGE, riseThresholds } from './auto';
import {
  createCoach,
  LOST_AFTER_MS,
  SIDE_ONLY,
  STAND_STILL,
  type Coach,
  type CoachExercise,
  type CoachOptions,
  type CoachStep,
} from './coach';
import { exerciseById, exerciseFor, FRAMING_OK, type Frame, type Point } from './pose';
import * as S from './sim';
import * as index from './index';

const FPS = 20;
const STEP = 1000 / FPS;

/** Flessioni di fronte: spalle larghe 0,2 dell'immagine; `ratio` = altezza sulle mani / spalle. */
function front(ratio: number): Point[] {
  const points: Point[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0 }));
  const width = 0.2 * S.SIZE.w;
  const wrist = 600;
  const shoulder = wrist - ratio * width;
  const put = (i: number, x: number, y: number, v = 0.95) =>
    (points[i] = { x: x / S.SIZE.w, y: y / S.SIZE.h, v });
  [-1, 1].forEach((side, i) => {
    const x = 640 + (side * width) / 2;
    put(11 + i, x, shoulder);
    put(13 + i, x, (shoulder + wrist) / 2);
    put(15 + i, x, wrist);
    put(23 + i, x, shoulder, 0.2);
  });
  put(0, 640, shoulder - 20);
  return points;
}

/** A terra il telefono è più vicino: sdraiati il corpo è basso nell'immagine. */
const sim = (posture: S.Posture, floor = false) =>
  S.view(posture, { yaw: 90, distance: floor ? 2 : 2.8 }, floor);
/** In appoggio di profilo, con le braccia tese. */
const PLANK: S.Posture = { ...S.pushup(0), shoulder: [0, 0.358] };

/** Posa di partenza e posa in fondo, viste dal telefono. */
const POSES = {
  squat: { up: S.STAND, down: S.squat(1), floor: false },
  affondi: { up: S.STAND, down: S.lunge(1), floor: false },
  flessioni: { up: PLANK, down: S.pushup(1), floor: true },
  ponte: { up: S.supine(0), down: S.supine(1), floor: true },
} as const;

const move = (id: CoachExercise, seconds: number, hold = 0.5): Point[][] => {
  const { up, down, floor } = POSES[id];
  return S.play(
    up,
    [
      [down, seconds],
      [down, hold],
      [up, seconds],
    ],
    FPS,
  ).map((p) => sim(p, floor));
};
const still = (frame: Frame, seconds: number): Frame[] =>
  Array.from({ length: Math.round(seconds * FPS) }, () => frame);
const start = (id: CoachExercise) => sim(POSES[id].up, POSES[id].floor);

/** Manda i fotogrammi a un coach, con il tempo che continua da una chiamata all'altra. */
function feed(coach: Coach) {
  let t = 0;
  return (frames: readonly Frame[]): (CoachStep & { t: number })[] =>
    frames.map((frame) => {
      t += STEP;
      return { ...coach.push(t, frame, S.SIZE), t };
    });
}
const inputs = (steps: CoachStep[]) => steps.flatMap((s) => (s.input ? [s.input] : []));

/** Un coach già partito, pronto a contare. */
function started(id: CoachExercise, options?: CoachOptions) {
  const coach = createCoach(id, options);
  const push = feed(coach);
  push(still(start(id), 2.5));
  expect(coach.phase).toBe('set');
  return { coach, push };
}

const IDS = ['squat', 'affondi', 'flessioni', 'ponte'] as const;

describe('Coach: l’interfaccia unica (T-934, REQ-COA-02)', () => {
  it.each(IDS)('LAB-191: %s, pronto una volta sola, dopo un secondo da fermi', (id) => {
    const coach = createCoach(id);
    const push = feed(coach);
    const early = push(still(start(id), 0.9));
    expect(inputs(early)).toEqual([]);
    expect(coach.phase).toBe('waiting');
    expect(early.at(-1)!.advice).not.toBe('');
    const late = push(still(start(id), 1.5));
    const ready = late.findIndex((s) => s.input === 'coachReady');
    expect(late[ready]).toMatchObject({ advice: FRAMING_OK, ok: true });
    expect(coach.phase).toBe('set');
    // In serie non si danno più consigli.
    expect(late[ready + 1]).toMatchObject({ advice: '', ok: false });
    expect(late.filter((s) => s.input === 'coachReady')).toHaveLength(1);
  });

  it('LAB-192: la posa mancante ha il suo motivo', () => {
    const advice = (id: CoachExercise, frame: Frame, seconds = 1.5) =>
      feed(createCoach(id))(still(frame, seconds)).at(-1)!.advice;
    for (const id of IDS) expect(advice(id, null)).toBe('Non ti vedo');
    // Da accovacciati non c'è ancora il riferimento in piedi.
    expect(advice('squat', sim(S.squat(1)))).toBe('Stai in piedi, con le gambe distese.');
    expect(advice('affondi', sim(S.squat(1)))).toBe('Stai in piedi, a piedi uniti.');
    // Il primo fotogramma è in piedi, ma il riferimento non c'è ancora.
    const first = (id: CoachExercise) =>
      feed(createCoach(id, { autoStart: false }))([start(id)])[0];
    expect(first('squat')!.advice).toBe('Stai in piedi e fermo.');
    expect(first('affondi')!.advice).toBe('Stai a piedi uniti e fermo.');
    expect(first('ponte')!.advice).toBe(FRAMING_OK);
    // Il riferimento in piedi non è del ponte: in piedi il consiglio resta sull'inquadratura.
    const standing = feed(createCoach('ponte', { autoStart: false }))([sim(S.STAND)]);
    expect(standing[0]!.advice).toBe(FRAMING_OK);
    expect(advice('flessioni', sim(S.STAND))).toBe('Mettiti in appoggio.');
    expect(advice('ponte', sim(S.STAND), 0.5)).not.toBe(FRAMING_OK);
    const hidden = start('squat').map((p, i) => (i === 27 || i === 28 ? { ...p, v: 0 } : p));
    expect(advice('squat', hidden)).toBe('Allontanati: non vedo i piedi.');
  });

  it('LAB-207: flessioni, la vista vale dal secondo fotogramma e con l’inquadratura buona', () => {
    const coach = createCoach('flessioni', { autoStart: false });
    const push = feed(coach);
    expect(push(still(front(1.3), 0.1)).map((s) => s.ok)).toEqual([false, true]);
    const oneHand = front(1.3).map((p, i) => (i === 16 ? { ...p, v: 0 } : p));
    expect(push([oneHand])[0]).toMatchObject({
      ok: false,
      advice: 'Allontanati: non vedo le mani.',
    });
    // Il via da fuori fissa la vista, prima di cominciare a contare.
    coach.hold();
    expect([coach.phase, coach.view]).toEqual(['held', 'fronte']);
  });

  it('LAB-208: posa e fermezza buone, ma riferimento vecchio: non parte', () => {
    // Si vede solo il lato destro, con il bacino basso: la posa (media dei due lati) è in
    // piedi, il conteggio invece non aggiorna il suo riferimento.
    const low = start('squat').map((p, i) => {
      if (i === 24) return { ...p, y: p.y + 0.05 };
      return i === 23 ? { ...p, y: p.y - 0.05, v: 0.1 } : p;
    });
    const coach = createCoach('squat');
    const push = feed(coach);
    push(still(start('squat'), 0.9));
    push(still(null, 0.5));
    // Un fotogramma senza nessuno dopo 0,3 s: il secondo da fermi riparte da lì.
    const stale = push([...still(low, 0.3), null, ...still(low, 2)]);
    expect(inputs(stale)).toEqual([]);
    expect(stale.at(-1)!.advice).toBe(FRAMING_OK);
    expect(coach.fresh(stale.at(-1)!.t)).toBe(false);
    expect(inputs(push(still(start('squat'), 1.5)))[0]).toBe('coachReady');
  });

  it.each(IDS)('LAB-193: %s, una coachRep per ripetizione', (id) => {
    const { coach, push } = started(id);
    const steps = push([...move(id, 1), ...move(id, 1), ...move(id, 1)]);
    expect(inputs(steps).filter((i) => i === 'coachRep')).toHaveLength(3);
    expect(coach.count).toBe(3);
  });

  it('LAB-194: ferma è di nuovo nella posa di partenza da un secondo, non in movimento', () => {
    const { push } = started('squat');
    const moving = push(move('squat', 2));
    const rep = moving.findIndex((s) => s.input === 'coachRep');
    expect(rep).toBeGreaterThan(20);
    // Il primo secondo la finestra è ancora quella di quando si era fermi.
    expect(inputs(moving.slice(20))).toEqual(['coachRep']);
    const after = push(still(start('squat'), 2));
    expect(inputs(after).length).toBeGreaterThan(5);
    expect(new Set(inputs(after))).toEqual(new Set(['coachStill']));
    // Accovacciati e fermi non vale.
    expect(inputs(push(still(sim(S.squat(1)), 2)).slice(20))).toEqual([]);
  });

  it('LAB-195: persa dopo 1,5 s fuori, una volta; al rientro di nuovo pronto', () => {
    const { push } = started('squat');
    const gone = push(still(null, 4));
    expect(inputs(gone)).toEqual(['coachLost']);
    const lost = gone.find((s) => s.input === 'coachLost')!;
    expect([lost.t - gone[0]!.t, LOST_AFTER_MS]).toEqual([1500, 1500]);
    expect(gone.at(-1)!.out).toBe(true);
    const back = push(still(start('squat'), 2));
    expect(back[0]).toMatchObject({ input: 'coachReady', out: false });
    expect(inputs(back.slice(1))).not.toContain('coachReady');
    // Anche oltre i lati dell'immagine è fuori.
    const side = start('squat').map((p) => ({ ...p, x: p.x + 0.6 }));
    expect(inputs(push(still(side, 3))).filter((i) => i === 'coachLost')).toHaveLength(1);
    // Un'assenza breve non dice niente.
    push(still(start('squat'), 1));
    expect(inputs(push(still(null, 1.4)))).toEqual([]);
  });

  it('LAB-196: una ripetizione toglie "persa": se si è ancora fuori, lo ridice', () => {
    // Fuori di lato con i punti ancora leggibili: il conteggio va avanti.
    const { coach, push } = started('squat');
    const out = (frames: Point[][]) =>
      frames.map((f) => f.map((p, i) => (i === 11 ? { ...p, x: 0.99 } : p)));
    push(out(still(start('squat'), 2) as Point[][]));
    const steps = push(out(move('squat', 1)));
    const rep = steps.findIndex((s) => s.input === 'coachRep');
    expect(coach.count).toBe(1);
    expect(steps[rep + 1]!.input).toBe('coachLost');
  });

  it('LAB-197: senza via automatico lo dà chi chiama; in attesa del conto non si conta', () => {
    const coach = createCoach('squat', { autoStart: false });
    const push = feed(coach);
    const waiting = push(still(start('squat'), 3));
    expect(inputs(waiting)).toEqual([]);
    expect(waiting.at(-1)).toMatchObject({ advice: FRAMING_OK, ok: true });
    expect([coach.phase, coach.referenced, coach.view]).toEqual(['waiting', true, null]);
    coach.hold();
    const held = push([...move('squat', 1), ...move('squat', 1)]);
    expect(coach.phase).toBe('held');
    expect(inputs(held)).toEqual([]);
    expect(held.at(-1)).toMatchObject({ advice: '', ok: false });
    expect(coach.count).toBe(0);
    coach.start();
    expect(coach.phase).toBe('set');
    expect(inputs(push(move('squat', 1)))).toContain('coachRep');
    expect(coach.count).toBe(1);
  });

  it('LAB-198: il riferimento vecchio non dà il via', () => {
    const coach = createCoach('squat');
    const push = feed(coach);
    push(still(start('squat'), 0.8));
    expect(coach.fresh(800)).toBe(true);
    expect(coach.fresh(3000)).toBe(false);
  });

  it('LAB-199: flessioni di fronte, vista fissata al via, soglie e conteggio suoi', () => {
    const coach = createCoach('flessioni');
    const push = feed(coach);
    const top = front(1.3);
    expect(coach.thresholds).toEqual(exerciseById('flessioni').thresholds);
    push(still(top, 2.5));
    expect([coach.phase, coach.view]).toEqual(['set', 'fronte']);
    expect(coach.thresholds).toEqual(exerciseFor('flessioni', 'fronte').thresholds);
    const rep = [...still(front(0.5), 0.7), ...still(top, 0.7)];
    const steps = push([...rep, ...rep]);
    expect(inputs(steps).filter((i) => i === 'coachRep')).toHaveLength(2);
    expect([coach.count, coach.sideCount]).toEqual([2, 0]);
    // Si legge il rapporto di fronte, non l'angolo del gomito.
    expect(steps.at(-1)!.reading.angle).toBeCloseTo(130, 0);
  });

  it('LAB-200: le soglie tarate di ogni vista arrivano al conteggio', () => {
    const lato = { lo: 20, hi: 30 };
    const fronte = { lo: 40, hi: 60 };
    const side = started('flessioni', { thresholds: { lato, fronte } });
    expect([side.coach.view, side.coach.thresholds]).toEqual(['lato', lato]);
    side.push(move('flessioni', 1));
    expect(side.coach.count).toBe(0);
    const coach = createCoach('flessioni', { thresholds: { fronte } });
    const push = feed(coach);
    push(still(front(1.3), 2.5));
    expect(coach.thresholds).toEqual(fronte);
    push([...still(front(0.5), 0.7), ...still(front(1.3), 0.7)]);
    expect(coach.count).toBe(0);
    expect(createCoach('squat', { thresholds: { lato } }).thresholds).toEqual(
      riseThresholds('squat'),
    );
    expect(createCoach('affondi').thresholds).toEqual(riseThresholds('affondi'));
    expect(createCoach('ponte').thresholds).toEqual(BRIDGE);
  });

  it('LAB-201: senza attesa (un video) la vista si riconosce dopo 1 s', () => {
    const coach = createCoach('flessioni', { autoStart: false });
    coach.start();
    const push = feed(coach);
    push(still(front(1.3), 1));
    expect(coach.view).toBeNull();
    push(still(front(1.3), 0.2));
    expect(coach.view).toBe('fronte');
    // Fissata: non cambia più.
    push(still(start('flessioni'), 2));
    expect(coach.view).toBe('fronte');

    // Di profilo; una vista vista per meno di un secondo non passa il suo tempo alla seguente.
    const side = createCoach('flessioni', { autoStart: false });
    side.start();
    const next = feed(side);
    next(still(front(1.3), 0.6));
    next(still(start('flessioni'), 0.6));
    expect(side.view).toBeNull();
    next(still(start('flessioni'), 0.6));
    expect(side.view).toBe('lato');
  });

  it('LAB-202: in diagonale si chiede di girarsi, dopo 10 s vale la vista più vicina', () => {
    // Spalle poco più strette del busto: né di fronte né di lato.
    const half = front(1.3).map((p, i) => (i === 23 || i === 24 ? { ...p, x: p.x + 0.234 } : p));
    const waiting = feed(createCoach('flessioni', { autoStart: false }));
    expect(waiting(still(half, 9.9)).at(-1)!.advice).toBe(
      'Girati: di fronte o di profilo al telefono.',
    );
    expect(waiting(still(half, 0.3)).at(-1)!.advice).toBe('Uso la vista di fronte, la più vicina.');
    const coach = createCoach('flessioni');
    feed(coach)(still(half, 12.5));
    expect([coach.phase, coach.view]).toEqual(['set', 'fronte']);
  });

  it('LAB-203: il ponte di testa non parte e avvisa; il riferimento perso avvisa', () => {
    // Ginocchia altissime rispetto alla lunghezza del corpo: visto dalla testa o dai piedi.
    const head = S.view(S.supine(0), { yaw: 90, distance: 1.5 }, true).map((p, i) =>
      i === 25 || i === 26 ? { ...p, y: p.y - 0.35 } : p,
    );
    const bridge = feed(createCoach('ponte'))(still(head, 2));
    expect(bridge.at(-1)).toMatchObject({ advice: SIDE_ONLY, warning: SIDE_ONLY, ok: false });
    expect(bridge.at(-1)!.input).toBeNull();
    const side = feed(createCoach('ponte'))(still(start('ponte'), 0.2));
    expect(side.at(-1)!.warning).toBe('');
    const { push } = started('squat');
    expect(push(still(start('squat'), 1)).at(-1)!.warning).toBe('');
    expect(push(still(sim(S.squat(1)), 8)).at(-1)!.warning).toBe(STAND_STILL);
    // Le flessioni non hanno questi avvisi; prima del via nemmeno lo squat.
    expect(feed(createCoach('flessioni'))([front(1.3)])[0]!.warning).toBeNull();
    expect(feed(createCoach('squat'))([start('squat')])[0]!.warning).toBeNull();
  });

  it.each(['squat', 'flessioni'] as const)(
    'LAB-204: %s, lo scheletro assurdo per 1 s chiede un riavvio',
    (id) => {
      // Ginocchio e gomito lontanissimi.
      const broken = start(id).map((p, i) =>
        [13, 14, 25, 26].includes(i) ? { ...p, x: p.x + 0.3 } : p,
      );
      const steps = feed(createCoach(id))(still(broken, 1.5));
      expect(steps.filter((s) => s.restart)).toHaveLength(1);
      expect(steps[20]!.restart).toBe(true);
      expect(steps.at(-1)!.reading.skip).toBe('scheletro');
      expect(feed(createCoach(id))(still(start(id), 2)).some((s) => s.restart)).toBe(false);
    },
  );

  it('LAB-205: che cosa si è letto, i motivi degli scarti e il confronto di lato', () => {
    const { coach, push } = started('squat');
    expect(push([null])[0]!.reading).toEqual({
      visible: false,
      angle: null,
      counted: false,
      skip: 'nessuno',
    });
    expect(coach.rejected).toEqual({});
    push(
      S.play(
        S.STAND,
        [
          [S.SIT, 1.5],
          [S.STAND, 1.5],
          [S.STAND, 1],
        ],
        FPS,
      ).map((p) => sim(p)),
    );
    expect(coach.rejected).toEqual({ seduto: 1 });
    expect(coach.count).toBe(0);
    expect(coach.sideCount).toBe(1);
    const pushups = started('flessioni');
    expect(pushups.push([start('flessioni')])[0]!.reading).toMatchObject({ visible: true });
  });

  it('LAB-206: dal modulo si prendono coach, soglia di perdita e frasi', () => {
    expect(index).toMatchObject({ createCoach, LOST_AFTER_MS, SIDE_ONLY, STAND_STILL });
  });
});

describe('Coach: il lato dell’uscita (T-935)', () => {
  const at = (x: number, joint = 11): Point[] => {
    const points: Point[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 1 }));
    points[joint] = { x, y: 0.5, v: 1 };
    return points;
  };

  it.each([11, 12, 23, 24])('spalle o bacino (punto %i) oltre il margine', (joint) => {
    expect(index.sideOf(at(0.019, joint))).toBe('left');
    expect(index.sideOf(at(0.981, joint))).toBe('right');
    expect(index.sideOf(at(0.02, joint))).toBeNull();
    expect(index.sideOf(at(0.98, joint))).toBeNull();
  });

  it('gli altri punti e nessuno davanti non hanno lato', () => {
    expect(index.sideOf(at(0, 15))).toBeNull();
    expect(index.sideOf(null)).toBeNull();
  });

  it('il bordo arriva dopo 200 ms, prima dello specchio; sparito, resta il lato', () => {
    const { push } = started('squat');
    const out = push(still(at(0.999), 0.4));
    expect(out[0]!.edge).toBeNull();
    expect(out.at(-1)).toMatchObject({ edge: 'right', out: false });
    expect(push(still(null, 0.3)).at(-1)!.edge).toBe('right');
    expect(push(still(start('squat'), 0.3)).at(-1)!.edge).toBeNull();
    // Dentro e poi sparito: non si sa da che lato.
    expect(push(still(null, 0.5)).at(-1)!.edge).toBeNull();
  });
});
