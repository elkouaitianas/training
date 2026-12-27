// Il Coach di un allenamento (T-935): runner vero, conteggio vero, fotocamera e rilevamento finti.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG } from '../../../content';
import { compile } from '../../../domain/compiler';
import { STAND_STILL, type Frame } from '../../../domain/coach';
import * as S from '../../../domain/coach/sim';
import type { Step, Workout } from '../../../domain/model';
import { createFeedback, DEFAULT_FEEDBACK_SETTINGS, type Cue } from '../../../feedback';
import { CoachError, type CoachStore } from '../../../platform/coach';
import type { PoseClientEvents } from '../../../platform/coach/client';
import { createRunner, type RunnerDeps } from '../../../runner';
import {
  createCoachController,
  REMIND_MS,
  SPEECH_LIMIT_MS,
  STALL_MS,
  type ControllerDeps,
} from './controller';
import { COUNTED_IDS } from './ids';
import { missing } from './text';

const FRAME_MS = 50;

/** In piedi, di profilo, con tutto il corpo nell'immagine; `down` = in fondo. */
const body = (posture: S.Posture, floor = false) =>
  S.view(posture, { yaw: 90, distance: floor ? 2 : 2.8 }, floor);
const UP = body(S.STAND);
const DOWN = body(S.squat(1));
const shifted = (frame: typeof UP, dx: number) => frame.map((p) => ({ ...p, x: p.x + dx }));

const track = () => {
  const listeners: (() => void)[] = [];
  return {
    stop: vi.fn(),
    addEventListener: (_: string, cb: () => void) => listeners.push(cb),
    end: () => listeners.forEach((cb) => cb()),
  };
};

interface Options {
  cached?: boolean;
  download?: CoachStore['download'];
  camera?: () => Promise<MediaStream>;
  ready?: Promise<void>;
}

function setup(options: Options = {}) {
  const time = { now: 1000 };
  const tracks = [track()];
  const stream = { getTracks: () => tracks } as unknown as MediaStream;
  const client = {
    events: null as PoseClientEvents | null,
    restart: vi.fn(),
    close: vi.fn(),
    busy: false,
  };
  let sent = 0;
  let videoTime = 0;
  let coachFrame: (() => void) | null = null;
  const store = {
    total: 100,
    state: vi.fn(async () => (options.cached ? 'ready' : 'absent')),
    download: vi.fn(
      options.download ?? (async (onProgress) => onProgress?.(50, 100)),
    ) as CoachStore['download'],
    read: vi.fn(async () => ({ loader: new Blob(), wasm: new Blob(), model: new Blob() })),
    cancel: vi.fn(async () => {}),
    remove: vi.fn(async () => {}),
  } satisfies CoachStore;
  const deps: Partial<ControllerDeps> = {
    store,
    camera: vi.fn(options.camera ?? (async () => stream)),
    client: ((_files: unknown, events: PoseClientEvents) => {
      client.events = events;
      return {
        ready: options.ready ?? Promise.resolve(),
        get busy() {
          return client.busy;
        },
        send: () => void sent++,
        restart: client.restart,
        close: client.close,
      };
    }) as unknown as ControllerDeps['client'],
    now: () => time.now,
    requestFrame: (cb) => ((coachFrame = cb), 1),
    cancelFrame: vi.fn(() => (coachFrame = null)),
  };
  vi.spyOn(HTMLMediaElement.prototype, 'currentTime', 'get').mockImplementation(() => videoTime);
  const controller = createCoachController(deps);

  const said: string[] = [];
  /** La voce finta: la frase in corso finisce dopo `lasts`; una nuova la sostituisce. */
  const voice = { lasts: 2000, end: 0, done: undefined as (() => void) | undefined };
  function finish() {
    const { done } = voice;
    voice.done = undefined;
    done?.();
  }
  const cues: Cue[] = [];
  const feedback = createFeedback({
    catalog: CATALOG.exercises,
    getSettings: () => DEFAULT_FEEDBACK_SETTINGS,
    sound: { play: (sound) => cues.push({ sound }), unlock: () => Promise.resolve() },
    haptics: { vibrate: (vibrate) => cues.push({ vibrate }) },
    voice: {
      speak: (text, done) => {
        finish();
        said.push(text);
        [voice.done, voice.end] = [done, time.now + voice.lasts];
      },
      cancel: () => undefined,
    },
  });
  let runnerFrame: (() => void) | null = null;
  const runnerDeps: RunnerDeps = {
    clock: { now: () => time.now },
    feedback,
    wakeLock: { acquire: async () => {}, release: async () => {}, active: false },
    fullscreen: { enter: async () => {}, exit: async () => {} },
    onVisibilityChange: () => () => {},
    requestFrame: (cb) => ((runnerFrame = cb), 1),
    cancelFrame: () => (runnerFrame = null),
  };
  /** Un fotogramma: passa il tempo, il video avanza e arriva la risposta del rilevamento. */
  function step(points?: Frame, ms = FRAME_MS) {
    time.now += ms;
    videoTime += ms / 1000;
    if (time.now >= voice.end) finish();
    runnerFrame?.();
    coachFrame?.();
    if (points !== undefined) client.events!.pose(points);
  }
  const hold = (points: Frame, seconds: number) => {
    for (let i = 0; i < (seconds * 1000) / FRAME_MS; i++) step(points);
  };
  /** Una ripetizione di squat: giù, fermo, su. */
  const rep = (up = UP, down = DOWN) => {
    for (const p of S.play(S.STAND, [[S.STAND, 0.4]], 20)) step(body(p));
    hold(down, 0.6);
    hold(up, 0.8);
  };

  function workout(steps: Step[]): Workout {
    return {
      id: 'gambe-base',
      name: 'W',
      description: 'd',
      categories: ['full-body'],
      level: 'intermedio',
      equipment: 'nessuna',
      countdownSec: 3,
      transitionSec: 5,
      blocks: [{ rounds: 1, steps, restBetweenStepsSec: 0, restBetweenRoundsSec: 0 }],
    };
  }
  async function run(...steps: Step[]) {
    const progress: unknown[] = [];
    await controller.prepare((p) => progress.push(p));
    const video = document.querySelector('video')!;
    Object.defineProperties(video, {
      readyState: { value: 4, configurable: true },
      videoWidth: { value: S.SIZE.w, configurable: true },
      videoHeight: { value: S.SIZE.h, configurable: true },
    });
    const runner = createRunner(
      compile(workout(steps), CATALOG.exercises),
      runnerDeps,
      COUNTED_IDS,
    );
    const unbind = controller.bind(runner, feedback, (id) => CATALOG.exercises[id]!);
    const slot = document.createElement('div');
    controller.setSlot(slot);
    runner.start();
    runner.skip();
    step(undefined, 700);
    if (runner.getSnapshot().segment!.kind === 'countdown') runner.skip();
    return { runner, progress, slot, unbind, video };
  }
  return {
    controller,
    deps,
    store,
    client,
    tracks,
    said,
    voice,
    cues,
    time,
    step,
    hold,
    rep,
    run,
    sent: () => sent,
  };
}

const reps = (exerciseId: string, n: number): Step => ({ kind: 'reps', exerciseId, reps: n });
const SQUAT = [reps('squat', 3), reps('crunch', 5)];

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('accensione (REQ-COA-06, T-935)', () => {
  it('apre la fotocamera una volta, scarica e avvia; il video è nella pagina, nascosto', async () => {
    const h = setup();
    const progress: unknown[] = [];
    await h.controller.prepare((p) => progress.push(p));
    expect(progress).toEqual([
      { stage: 'camera' },
      { stage: 'download', received: 50, total: 100 },
      { stage: 'load' },
    ]);
    expect(h.deps.camera).toHaveBeenCalledTimes(1);
    const video = document.querySelector('video')!;
    expect(video).toMatchObject({ muted: true, playsInline: true, className: 'coach-source' });
    expect(video.getAttribute('aria-hidden')).toBe('true');
    expect(h.controller.stream()!.getTracks()).toBe(h.controller.stream()!.getTracks());
    h.controller.dispose();
    h.controller.dispose();
    expect(h.tracks[0]!.stop).toHaveBeenCalledTimes(1);
    expect(h.store.cancel).toHaveBeenCalledTimes(1);
    expect(h.client.close).toHaveBeenCalledTimes(1);
    expect(h.controller.stream()).toBeNull();
    expect(document.querySelector('video')).toBeNull();
  });

  it('con i file già pronti non parla di scaricamento', async () => {
    const h = setup({ cached: true });
    const progress: unknown[] = [];
    await h.controller.prepare((p) => progress.push(p));
    expect(progress).toEqual([{ stage: 'camera' }, { stage: 'load' }]);
    h.controller.dispose();
  });

  it.each([
    ['NotAllowedError', 'denied'],
    ['NotFoundError', 'missing'],
    ['NotReadableError', 'busy'],
    ['TypeError', 'camera'],
  ])('fotocamera %s: %s, e non si scarica niente', async (name, kind) => {
    const h = setup({ camera: () => Promise.reject(new DOMException('', name)) });
    await expect(h.controller.prepare(() => {})).rejects.toMatchObject({ kind });
    expect(h.store.download).not.toHaveBeenCalled();
  });

  it.each(['network', 'quota', 'damaged'] as const)(
    'scaricamento fallito (%s): motivo e fotocamera spenta',
    async (kind) => {
      const h = setup({ download: () => Promise.reject(new CoachError(kind)) });
      await expect(h.controller.prepare(() => {})).rejects.toMatchObject({ kind });
      expect(h.tracks[0]!.stop).toHaveBeenCalled();
      expect(document.querySelector('video')).toBeNull();
    },
  );

  it('il rilevamento non parte: motivo e fotocamera spenta', async () => {
    const ready = Promise.reject(new Error('no'));
    ready.catch(() => {});
    const h = setup({ ready });
    await expect(h.controller.prepare(() => {})).rejects.toMatchObject({ kind: 'detector' });
    expect(h.tracks[0]!.stop).toHaveBeenCalled();
  });

  it('spento mentre si apre la fotocamera: la fotocamera si chiude', async () => {
    let open!: (stream: MediaStream) => void;
    const h = setup({ camera: () => new Promise((resolve) => (open = resolve)) });
    const done = h.controller.prepare(() => {});
    h.controller.dispose();
    const late = [track()];
    open({ getTracks: () => late } as unknown as MediaStream);
    await expect(done).rejects.toMatchObject({ kind: 'camera' });
    expect(late[0]!.stop).toHaveBeenCalled();
    expect(h.store.download).not.toHaveBeenCalled();
  });

  it('fotocamera persa durante la preparazione: non è pronto', async () => {
    const h = setup();
    h.store.read.mockImplementationOnce(async () => {
      h.tracks[0]!.end();
      return { loader: new Blob(), wasm: new Blob(), model: new Blob() };
    });
    await expect(h.controller.prepare(() => {})).rejects.toMatchObject({ kind: 'lost' });
  });
});

describe('posizione e serie (REQ-COA-01, REQ-COA-02, REQ-COA-03)', () => {
  it('si presenta con nome, volte e posizione; dice che cosa manca; poi "Via"', async () => {
    const h = setup();
    const { runner, slot } = await h.run(...SQUAT);
    expect(h.said.at(-1)).toBe('Scuòt, 3 volte. Mettiti in piedi davanti al telefono.');
    expect(h.controller.getView()).toMatchObject({
      mirror: { message: 'Mettiti in piedi davanti al telefono.' },
      sagoma: false,
      edge: null,
      hint: null,
    });
    // Nessuno davanti: scritto subito dopo 0,7 s, detto dopo la presentazione.
    h.hold(null, 4);
    expect(h.controller.getView().mirror).toEqual({ message: 'Non ti vedo' });
    expect(h.said.at(-1)).toBe('Non ti vedo');
    expect(h.cues).not.toContainEqual({ sound: 'go' });
    h.cues.length = 0;
    h.hold(UP, 2);
    expect(runner.getSnapshot().state.coach?.phase).toBe('set');
    expect(h.cues).toEqual([{ sound: 'go' }, { vibrate: 'long' }]);
    expect(h.said).toContain('Via');
    expect(h.controller.getView()).toMatchObject({ mirror: null, sagoma: true, hint: 'Via!' });
    expect(slot.querySelector('svg.figure')).not.toBeNull();
    // La sagoma si disegna tra un'analisi e l'altra.
    expect(slot.querySelector('svg.figure path')).not.toBeNull();
  });

  it('da fermi nella posa scrive "Resta fermo."', async () => {
    const h = setup();
    await h.run(...SQUAT);
    h.hold(UP, 0.85);
    expect(h.controller.getView().mirror).toEqual({ message: 'Resta fermo.' });
  });

  it('ogni ripetizione si sente; l’ultima chiude la serie e il resto va a tempo', async () => {
    const h = setup();
    const { runner, slot } = await h.run(...SQUAT);
    h.hold(UP, 2);
    h.said.length = 0;
    h.rep();
    expect(runner.getSnapshot().state.coach?.reps).toBe(1);
    h.rep();
    expect(h.said).toEqual(['due', 'ultima']);
    expect(h.controller.getView()).toMatchObject({ counted: true, lunges: false, hint: '' });
    h.rep();
    expect(runner.getSnapshot().segment).toMatchObject({ exerciseId: 'crunch' });
    expect(slot.querySelector('svg')).toBeNull();
    expect(h.said.at(-1)).toBe('Crànch. A tempo: non ti conto');
    runner.skip();
    expect(h.controller.getView()).toMatchObject({
      mirror: null,
      sagoma: false,
      hint: 'A tempo: non ti conto',
      guideFromMs: null,
      counted: true,
    });
    runner.skip();
    expect(runner.getSnapshot().state.status).toBe('finished');
    expect(h.tracks[0]!.stop).toHaveBeenCalled();
    expect(h.controller.getView()).toMatchObject({ counted: true, hint: null, mirror: null });
  });

  it('senza ripetizioni per 8 s dice quante ne mancano, una volta sola', async () => {
    const h = setup();
    await h.run(...SQUAT);
    h.hold(UP, 2);
    h.said.length = 0;
    h.hold(UP, REMIND_MS / 1000 - 1.5);
    expect(h.said).toEqual([]);
    h.hold(UP, 3);
    expect(h.said).toEqual(['Ne mancano 3.']);
    h.hold(UP, 2);
    expect(h.said).toEqual(['Ne mancano 3.']);
    h.rep();
    h.said.length = 0;
    // Dopo una ripetizione il conto degli 8 s riparte.
    // La nuova pausa di 8 s dà un nuovo promemoria.
    h.hold(UP, 7.5);
    expect(h.said).toEqual(['Ne mancano 2.']);
    expect([missing(1), missing(2)]).toEqual(['Ne manca una.', 'Ne mancano 2.']);
  });

  it('la figura guida ha un tempo suo, che riparte al via', async () => {
    const h = setup();
    const { runner } = await h.run(...SQUAT);
    const before = h.controller.getView().guideFromMs!;
    h.hold(null, 3);
    expect(h.controller.getView().guideFromMs).toBe(before);
    h.hold(UP, 2);
    expect(h.controller.getView().guideFromMs).toBeGreaterThan(before);
    expect(h.controller.getView().guideFromMs).toBeLessThanOrEqual(
      runner.getSnapshot().workoutElapsedMs,
    );
  });

  it('affondi: "Fai il passo" al via, e il riepilogo lo sa', async () => {
    const h = setup();
    await h.run(reps('affondi-sul-posto', 2), reps('crunch', 5));
    expect(h.said.at(-1)).toContain('a piedi uniti');
    h.hold(UP, 2);
    expect(h.said).toContain('Via! Fai il passo.');
    expect(h.controller.getView().hint).toBe('Via! Fai il passo.');
    for (let i = 0; i < 1; i++) {
      h.hold(UP, 0.5);
      h.hold(body(S.lunge(1)), 0.8);
      h.hold(UP, 1);
    }
    expect(h.controller.getView()).toMatchObject({ counted: true, lunges: true });
  });
});

describe('uscita dall’inquadratura (REQ-COA-02)', () => {
  it.each([
    // Nell'immagine a sinistra = sullo schermo, specchiato, a destra.
    [-0.49, 'right', 'Spostati a sinistra.'],
    [0.49, 'left', 'Spostati a destra.'],
  ] as const)('spostato di %s: bordo subito, specchio dopo 1,5 s', async (dx, edge, message) => {
    const h = setup();
    const { runner } = await h.run(...SQUAT);
    h.hold(UP, 2);
    const out = shifted(UP, dx);
    h.said.length = 0;
    h.hold(out, 0.4);
    expect(h.controller.getView()).toMatchObject({ edge, mirror: null, sagoma: true });
    h.hold(out, 1.5);
    expect(h.controller.getView()).toMatchObject({ mirror: { message }, sagoma: false });
    expect(h.said).toEqual([`Non ti vedo tutto. ${message}`]);
    expect(runner.getSnapshot().state.coach).toMatchObject({ lost: true, reps: 0 });
    // Sparito del tutto: resta il lato da cui è uscito.
    h.hold(null, 0.5);
    expect(h.controller.getView().mirror).toEqual({ message });
    h.hold(UP, 2);
    expect(h.controller.getView()).toMatchObject({ edge: null, mirror: null, sagoma: true });
    expect(h.said.at(-1)).toBe('Ti vedo. Riprendi.');
  });

  it('in pausa niente fotogrammi; alla ripresa chi manca risulta perso', async () => {
    const h = setup();
    const { runner } = await h.run(...SQUAT);
    h.hold(UP, 2);
    runner.pause();
    const sent = h.sent();
    h.hold(null, 8);
    expect(h.sent()).toBe(sent);
    expect(runner.getSnapshot().state.coach).toMatchObject({ phase: 'set', lost: false });
    runner.resume();
    h.hold(null, 2);
    expect(runner.getSnapshot().state.coach).toMatchObject({ phase: 'set', lost: true });
    expect(h.controller.getView().mirror).toEqual({ message: 'Torna nell’inquadratura.' });
  });

  it('"Ricomincia": un coach nuovo, di nuovo la posizione', async () => {
    const h = setup();
    const { runner, slot } = await h.run(...SQUAT);
    h.hold(UP, 2);
    h.rep();
    runner.restartSegment();
    expect(slot.querySelector('svg')).toBeNull();
    expect(h.controller.getView().mirror).not.toBeNull();
    h.hold(UP, 2);
    expect(runner.getSnapshot().state.coach).toMatchObject({ phase: 'set', reps: 0 });
  });
});

describe('guasti (REQ-COA-05, T-935)', () => {
  it('nessuna analisi per 5 s: la serie va a tempo, la successiva si conta ancora', async () => {
    const h = setup();
    const { runner } = await h.run(reps('squat', 3), reps('squat', 3));
    h.step(UP, 1000);
    h.step(undefined, STALL_MS - 100);
    expect(runner.getSnapshot().state.coach?.phase).toBe('waiting');
    h.step(undefined, 200);
    expect(runner.getSnapshot().state.coach?.phase).toBeNull();
    expect(h.said.at(-1)).toBe('A tempo: non ti conto');
    expect(h.controller.getView().hint).toBe('A tempo: non ti conto');
    expect(h.tracks[0]!.stop).not.toHaveBeenCalled();
    runner.skip();
    h.step(null, 700);
    if (runner.getSnapshot().segment!.kind !== 'exercise') runner.skip();
    h.hold(null, 1);
    expect(runner.getSnapshot().segment).toMatchObject({ kind: 'exercise' });
    expect(runner.getSnapshot().state.coach?.phase).toBe('waiting');
  });

  it('la pausa non conta come attesa di un’analisi', async () => {
    const h = setup();
    const { runner } = await h.run(...SQUAT);
    runner.pause();
    h.step(undefined, 60_000);
    runner.resume();
    h.step(undefined, 1000);
    expect(runner.getSnapshot().state.coach?.phase).toBe('waiting');
  });

  it.each([
    [
      'la traccia della fotocamera finisce',
      (h: ReturnType<typeof setup>) => h.tracks[0]!.end(),
      'La fotocamera si è chiusa.',
    ],
    [
      'il worker dà errore',
      (h: ReturnType<typeof setup>) => h.client.events!.error(),
      'Il rilevamento si è fermato.',
    ],
  ])('%s, anche in pausa: due passaggi a tempo e Coach spento', async (_, break_, reason) => {
    const h = setup();
    const { runner } = await h.run(reps('squat', 3), reps('squat', 3), reps('squat', 3));
    runner.pause();
    break_(h);
    expect(h.tracks[0]!.stop).toHaveBeenCalled();
    h.step();
    expect(runner.getSnapshot().state.coach?.phase).toBe('waiting');
    runner.resume();
    h.step();
    expect(runner.getSnapshot().state.coach?.phase).toBeNull();
    runner.skip();
    h.step(undefined, 5000);
    h.step();
    expect(h.said.at(-1)).toBe(`${reason} Coach spento`);
    expect(h.controller.getView().hint).toBe(`${reason} Coach spento`);
    runner.skip();
    h.step(undefined, 5000);
    h.step();
    expect(h.controller.getView().hint).toBeNull();
  });

  it('sciolto il legame, il runner non muove più il Coach', async () => {
    const h = setup();
    const { runner, unbind } = await h.run(...SQUAT);
    const listener = vi.fn();
    const stop = h.controller.subscribe(listener);
    runner.skip();
    expect(listener).toHaveBeenCalled();
    stop();
    listener.mockClear();
    unbind();
    expect(h.deps.cancelFrame).toHaveBeenCalled();
    runner.restartSegment();
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('limiti e casi meno comuni (T-935)', () => {
  const intro = (said: string[]) => said.filter((s) => s.includes('Mettiti in piedi'));

  it('soglie: guasto dopo 5 s, promemoria dopo 8 s', () => {
    expect([STALL_MS, REMIND_MS]).toEqual([5000, 8000]);
  });

  it('la presentazione si dice una volta, anche dopo la pausa', async () => {
    const h = setup();
    const { runner } = await h.run(...SQUAT);
    h.hold(null, 8);
    runner.pause();
    runner.resume();
    h.step(null);
    expect(intro(h.said)).toHaveLength(1);
  });

  it('a Coach guasto la serie non viene presentata', async () => {
    const h = setup();
    const { runner } = await h.run(reps('squat', 3), reps('squat', 3));
    h.client.events!.error();
    h.step();
    runner.skip();
    h.step(undefined, 6000);
    h.step();
    expect(intro(h.said)).toHaveLength(1);
    expect(h.said.at(-1)).toBe('Il rilevamento si è fermato. Coach spento');
  });

  it('due serie a tempo per mancanza di analisi spengono la fotocamera', async () => {
    const h = setup();
    const { runner } = await h.run(reps('squat', 3), reps('squat', 3));
    h.step(undefined, STALL_MS);
    expect(h.tracks[0]!.stop).not.toHaveBeenCalled();
    runner.skip();
    h.step(undefined, 700);
    if (runner.getSnapshot().segment!.kind !== 'exercise') runner.skip();
    h.step(undefined, STALL_MS);
    h.step(undefined, STALL_MS);
    expect(runner.getSnapshot().state.coach?.fallbacks).toHaveLength(2);
    expect(h.tracks[0]!.stop).toHaveBeenCalled();
  });

  it('fuori da un esercizio niente sottotitolo del Coach', async () => {
    const h = setup();
    const { runner } = await h.run(...SQUAT);
    runner.skip();
    expect(runner.getSnapshot().segment!.kind).toBe('transition');
    expect(h.controller.getView().hint).toBeNull();
  });

  it('dopo l’ultima ripetizione il coach vecchio non scrive sulla serie nuova', async () => {
    const h = setup();
    const { runner } = await h.run(reps('squat', 3), reps('squat', 3));
    h.hold(UP, 2);
    h.rep();
    h.rep();
    h.rep();
    expect(runner.getSnapshot().state.index).toBeGreaterThan(1);
    expect(h.controller.getView().mirror).toBeNull();
  });

  it('avviso "fermati in piedi": una volta, dopo che regge', async () => {
    const h = setup();
    await h.run(...SQUAT);
    h.hold(UP, 2);
    h.hold(DOWN, 4);
    expect(h.said).not.toContain(STAND_STILL);
    expect(h.controller.getView().hint).not.toBe(STAND_STILL);
    h.hold(DOWN, 8);
    expect(h.controller.getView().hint).toBe(STAND_STILL);
    expect(h.said.filter((s) => s === STAND_STILL)).toHaveLength(1);
  });

  it('l’avviso deve reggere un secondo oltre la perdita del riferimento', async () => {
    const h = setup();
    await h.run(...SQUAT);
    h.hold(UP, 2);
    const from = h.time.now;
    while (!h.said.includes(STAND_STILL) && h.time.now - from < 30_000) h.step(DOWN);
    expect(h.time.now - from).toBeGreaterThanOrEqual(7000);
  });

  it('spento mentre il rilevamento parte: la preparazione non riesce', async () => {
    let start!: () => void;
    const h = setup({ ready: new Promise<void>((resolve) => (start = resolve)) });
    const done = h.controller.prepare(() => {});
    await vi.waitFor(() => expect(h.client.events).not.toBeNull());
    h.controller.dispose();
    start();
    await expect(done).rejects.toMatchObject({ kind: 'camera' });
  });

  it('fuori dall’inquadratura non si dice quante ne mancano', async () => {
    const h = setup();
    await h.run(...SQUAT);
    h.hold(UP, 2);
    h.hold(null, 10);
    expect(h.said.join()).not.toContain('mancano');
  });

  it('rientrato e poi sparito: il lato di prima non vale più', async () => {
    const h = setup();
    await h.run(...SQUAT);
    h.hold(UP, 2);
    h.hold(shifted(UP, 0.49), 2);
    h.hold(UP, 2);
    h.hold(null, 2);
    expect(h.controller.getView().mirror).toEqual({ message: 'Torna nell’inquadratura.' });
  });

  it('scheletro assurdo per 1 s: il rilevamento riparte', async () => {
    const h = setup();
    await h.run(...SQUAT);
    const broken = UP.map((p, i) => ([13, 14, 25, 26].includes(i) ? { ...p, x: p.x + 0.3 } : p));
    h.hold(broken, 1.5);
    expect(h.client.restart).toHaveBeenCalled();
  });

  it('un fotogramma alla volta, e mai due volte lo stesso', async () => {
    const h = setup();
    await h.run(...SQUAT);
    const before = h.sent();
    h.step();
    expect(h.sent()).toBe(before + 1);
    h.step(undefined, 0);
    expect(h.sent()).toBe(before + 1);
    h.client.busy = true;
    h.step();
    expect(h.sent()).toBe(before + 1);
  });

  it('spento durante lo scaricamento: il rilevamento non parte', async () => {
    const h = setup();
    h.store.read.mockImplementationOnce(async () => {
      h.controller.dispose();
      return { loader: new Blob(), wasm: new Blob(), model: new Blob() };
    });
    await expect(h.controller.prepare(() => {})).rejects.toMatchObject({ kind: 'camera' });
    expect(h.client.events).toBeNull();
  });
});

describe('revisione T-935, round 1', () => {
  const INTRO = 'Scuòt, 3 volte. Mettiti in piedi davanti al telefono.';

  it('1: le indicazioni aspettano la fine vera della presentazione', async () => {
    const h = setup();
    h.voice.lasts = 7000;
    await h.run(...SQUAT);
    h.hold(null, 5.5);
    // Scritta subito, non ancora detta.
    expect(h.controller.getView().mirror).toEqual({ message: 'Non ti vedo' });
    expect(h.said.at(-1)).toBe(INTRO);
    h.hold(null, 2);
    expect(h.said.at(-1)).toBe('Non ti vedo');
  });

  it('1: se la fine non arriva, si va avanti dopo il limite di sicurezza', async () => {
    const h = setup();
    h.voice.lasts = Infinity;
    await h.run(...SQUAT);
    h.hold(null, SPEECH_LIMIT_MS / 1000 - 2);
    expect(h.said.at(-1)).toBe(INTRO);
    h.hold(null, 2.5);
    expect(h.said.at(-1)).toBe('Non ti vedo');
    expect(SPEECH_LIMIT_MS).toBe(12_000);
  });

  it('1: il via è immediato anche durante la presentazione', async () => {
    const h = setup();
    h.voice.lasts = Infinity;
    await h.run(...SQUAT);
    h.hold(UP, 2);
    expect(h.said.slice(-2)).toEqual([INTRO, 'Via']);
  });

  it('2: "Ti vedo. Riprendi." non è tagliata e gli 8 s ripartono dal rientro', async () => {
    const h = setup();
    await h.run(...SQUAT);
    h.hold(UP, 2);
    h.rep();
    h.hold(null, 7);
    h.hold(UP, 0.5);
    expect(h.said.at(-1)).toBe('Ti vedo. Riprendi.');
    h.hold(UP, 7);
    expect(h.said.at(-1)).toBe('Ti vedo. Riprendi.');
    h.hold(UP, 2);
    expect(h.said.at(-1)).toBe('Ne mancano 2.');
  });

  it.each([
    ['lost', (h: ReturnType<typeof setup>) => h.tracks[0]!.end()],
    ['detector', (h: ReturnType<typeof setup>) => h.client.events!.error()],
  ])('3: guasto dopo "pronto" (%s): la vista lo dice', async (kind, break_) => {
    const h = setup();
    await h.controller.prepare(() => {});
    const listener = vi.fn();
    h.controller.subscribe(listener);
    break_(h);
    expect(h.controller.getView().failure).toBe(kind);
    expect(listener).toHaveBeenCalledTimes(1);
    // Uno solo, e niente dopo lo spegnimento.
    h.tracks[0]!.end();
    h.client.events!.error();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('3: spento da noi non è un guasto', async () => {
    const h = setup();
    await h.controller.prepare(() => {});
    h.controller.dispose();
    h.tracks[0]!.end();
    expect(h.controller.getView().failure).toBeNull();
  });

  it('3: in allenamento dice il motivo, subito e al passaggio a tempo', async () => {
    const h = setup();
    const { runner } = await h.run(reps('crunch', 5), reps('squat', 3));
    h.tracks[0]!.end();
    expect(h.said.at(-1)).toBe('La fotocamera si è chiusa.');
    runner.skip();
    h.step(undefined, 700);
    if (runner.getSnapshot().segment!.kind !== 'exercise') runner.skip();
    h.step();
    expect(h.said.at(-1)).toBe('La fotocamera si è chiusa. A tempo: non ti conto');
    expect(h.controller.getView().hint).toBe('La fotocamera si è chiusa. A tempo: non ti conto');
  });

  it('3: a serie contata aperta il motivo arriva insieme al passaggio a tempo', async () => {
    const h = setup();
    await h.run(...SQUAT);
    h.said.length = 0;
    h.tracks[0]!.end();
    h.step();
    expect(h.said).toEqual([
      'A tempo: non ti conto',
      'La fotocamera si è chiusa. A tempo: non ti conto',
    ]);
  });

  it('4a: annullato mentre controlla i file: non inizia a scaricare', async () => {
    const h = setup();
    h.store.state.mockImplementationOnce(async () => {
      h.controller.dispose();
      return 'absent';
    });
    await expect(h.controller.prepare(() => {})).rejects.toMatchObject({ kind: 'camera' });
    expect(h.store.download).not.toHaveBeenCalled();
  });

  it('6: fuori dall’inquadratura non dice "Fermati in piedi"', async () => {
    const h = setup();
    await h.run(...SQUAT);
    h.hold(UP, 2);
    h.hold(null, 15);
    expect(h.said).not.toContain(STAND_STILL);
  });

  it('8: la sagoma segue l’immagine che cambia forma', async () => {
    const h = setup();
    const { slot, video } = await h.run(...SQUAT);
    h.hold(UP, 2);
    const figure = () => slot.querySelector('svg.figure')!;
    expect(figure()).toHaveClass('wide');
    expect(figure().getAttribute('viewBox')).toBe(`0 0 ${S.SIZE.w} ${S.SIZE.h}`);
    Object.defineProperty(video, 'videoWidth', { value: 720, configurable: true });
    Object.defineProperty(video, 'videoHeight', { value: 1280, configurable: true });
    h.step(UP);
    expect(figure()).not.toHaveClass('wide');
    expect(figure().getAttribute('viewBox')).toBe('0 0 720 1280');
  });

  it('9: alla ripresa il video riparte', async () => {
    const h = setup();
    const { runner } = await h.run(...SQUAT);
    runner.pause();
    vi.mocked(HTMLMediaElement.prototype.play).mockClear();
    h.step();
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
    runner.resume();
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
  });

  it('9: la figura guida di una serie nuova riparte da lì', async () => {
    const h = setup();
    const { runner } = await h.run(reps('squat', 3), reps('squat', 3));
    h.hold(null, 3);
    runner.skip();
    h.step(undefined, 700);
    if (runner.getSnapshot().segment!.kind !== 'exercise') runner.skip();
    h.step();
    const elapsed = runner.getSnapshot().workoutElapsedMs;
    expect(elapsed - h.controller.getView().guideFromMs!).toBeLessThanOrEqual(100);
  });

  it('9: senza immagine pronta non manda fotogrammi', async () => {
    const h = setup();
    const { video } = await h.run(...SQUAT);
    Object.defineProperty(video, 'readyState', { value: 1, configurable: true });
    const before = h.sent();
    h.step();
    expect(h.sent()).toBe(before);
  });
});
