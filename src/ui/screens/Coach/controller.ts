// Il Coach di un allenamento (T-935): fotocamera, rilevamento, un conteggio per ogni serie, voce.
// Parla con il runner e pubblica la vista per le schermate. Senza React.
import {
  createAnnouncer,
  createCoach,
  createSteady,
  FRAMING_OK,
  type Coach,
  type CoachStep,
  type Frame,
  type Side,
} from '../../../domain/coach';
import { coachPhase, coachSpent, repsLeft } from '../../../domain/engine';
import type { Exercise } from '../../../domain/model/types';
import { TIMED_PHRASE, type Feedback } from '../../../feedback';
import { CoachError, coachStore, type CoachStore } from '../../../platform/coach';
import { cameraErrorKind, openCamera } from '../../../platform/coach/camera';
import { createPoseClient, type PoseClient } from '../../../platform/coach/client';
import type { Runner, RunnerSnapshot } from '../../../runner';
import { createFigureView } from './figureView';
import { coachIdOf } from './ids';
import * as text from './text';
import type {
  CoachFailure,
  CoachFault,
  CoachSession,
  CoachView,
  Preparing,
  ScreenSide,
} from './types';

/** Nessuna analisi per così tanto: il rilevamento è guasto e la serie va a tempo. */
export const STALL_MS = 5000;
/** Senza ripetizioni per così tanto si dice quante ne mancano. */
export const REMIND_MS = 8000;
/** Se la fine di una frase non arriva, dopo così tanto si va avanti lo stesso. */
export const SPEECH_LIMIT_MS = 12_000;

export class CoachFailed extends Error {
  constructor(
    readonly kind: CoachFailure,
    options?: ErrorOptions,
  ) {
    super(`Coach: ${kind}`, options);
  }
}

export interface ControllerDeps {
  store: CoachStore;
  camera: () => Promise<MediaStream>;
  client: typeof createPoseClient;
  now: () => number;
  requestFrame: (cb: () => void) => number;
  cancelFrame: (id: number) => void;
}

const defaults: ControllerDeps = {
  store: coachStore,
  camera: openCamera,
  client: createPoseClient,
  now: () => performance.now(),
  requestFrame: (cb) => requestAnimationFrame(cb),
  cancelFrame: (id) => cancelAnimationFrame(id),
};

const HIDDEN: CoachView = {
  mirror: null,
  edge: null,
  sagoma: false,
  hint: null,
  guideFromMs: null,
  counted: false,
  lunges: false,
  failure: null,
};

/** Il lato dell'immagine e quello dello schermo, specchiato, sono opposti. */
const mirrored = (side: Side | null): ScreenSide | null =>
  side && (side === 'left' ? 'right' : 'left');

/** Ciò che dura una sola serie: rinasce a ogni (ri)partenza di un segmento. */
function newSet() {
  return {
    coach: null as Coach | null,
    steady: createSteady(),
    warning: createSteady(1000),
    announce: createAnnouncer(),
    figure: null as ReturnType<typeof createFigureView> | null,
    introduced: false,
    message: '',
    warned: '',
    /** L'avviso già detto. */
    warnSaid: '',
    /** Fino a quando una frase da non interrompere può ancora essere in corso; 0: nessuna. */
    holdUntil: 0,
    out: false,
    side: null as Side | null,
    edge: null as Side | null,
    /** Tempo di lavoro e conto all'ultima ripetizione (o al via). */
    since: 0,
    reps: 0,
    reminded: -1,
    guideFrom: 0,
    off: false,
  };
}

export function createCoachController(
  overrides: Partial<ControllerDeps> = {},
): Omit<CoachSession, 'Mirror'> {
  const deps = { ...defaults, ...overrides };
  let disposed = false;
  let stream: MediaStream | null = null;
  let video: HTMLVideoElement | null = null;
  let client: PoseClient | null = null;
  /** Fotocamera persa o rilevamento guasto: non si riprende. */
  let failure: CoachFault | null = null;

  let runner: Runner | null = null;
  let feedback: Feedback | null = null;
  let exerciseOf: ((id: string) => Exercise) | null = null;
  let run = -1;
  let set = newSet();
  let expecting = false;
  let analysedAt = 0;
  let sentAt = 0;
  let videoTime = -1;
  let frame: number | null = null;
  let slot: HTMLElement | null = null;
  const report = { counted: false, lunges: false };
  let view = HIDDEN;
  const listeners = new Set<() => void>();

  function publish(next: CoachView): void {
    if (JSON.stringify(next) === JSON.stringify(view)) return;
    view = next;
    for (const listener of listeners) listener();
  }

  /** Spegne la fotocamera e il rilevamento; il riepilogo resta. */
  function off(): void {
    client?.close();
    client = null;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    if (video) {
      video.srcObject = null;
      video.remove();
      video = null;
    }
  }

  function fault(kind: CoachFault): void {
    // Spento da noi, o già guasto: non c'è altro da dire.
    if (disposed || failure || !stream) return;
    failure = kind;
    off();
    // A serie contata il motivo si dice insieme al passaggio a tempo.
    if (runner && !expecting && runner.getSnapshot().state.status !== 'finished') {
      say(text.FAULT[kind]);
    }
    publish({ ...view, failure });
  }

  const say = (speak: string, done?: () => void) => feedback!.cue?.({ speak }, done);

  /** Una frase che le successive non devono tagliare. */
  function sayWhole(speak: string): void {
    const owner = set;
    owner.holdUntil = deps.now() + SPEECH_LIMIT_MS;
    say(speak, () => (owner.holdUntil = 0));
  }
  const held = (now: number) => now < set.holdUntil;

  /** L'esercizio della serie in corso e il suo id nel conteggio. */
  function current({ segment }: RunnerSnapshot) {
    const id = segment!.exerciseId!;
    return { id, coachId: coachIdOf(id)!, exercise: exerciseOf!(id) };
  }

  function render(snapshot: RunnerSnapshot): void {
    const { state, segment } = snapshot;
    const phase = coachPhase(state);
    const next: CoachView = { ...HIDDEN, ...report, failure };
    const spent = coachSpent(state);
    if (state.status === 'finished' || !segment || segment.kind !== 'exercise') {
      return publish(next);
    }
    if (!phase) {
      // A tempo, con il Coach acceso: va detto. Spento: solo dove si è spento.
      const why = failure ? `${text.FAULT[failure]} ` : '';
      next.hint = !spent ? why + TIMED_PHRASE : set.off ? why + text.OFF : null;
      return publish(next);
    }
    next.guideFromMs = set.guideFrom;
    next.edge = mirrored(set.edge);
    if (phase === 'waiting') {
      next.mirror = { message: set.message };
    } else if (set.out) {
      next.mirror = { message: set.side ? text.MOVE[set.side] : text.BACK_IN };
    } else {
      next.sagoma = true;
      const go = current(snapshot).id === 'affondi-sul-posto' ? text.GO_STEP : text.GO;
      next.hint = set.warned || (state.coach!.reps === 0 ? go : '');
    }
    publish(next);
  }

  function sync(): void {
    const snapshot = runner!.getSnapshot();
    const { state, workoutElapsedMs } = snapshot;
    const phase = coachPhase(state);
    if (snapshot.segmentRun !== run) {
      run = snapshot.segmentRun!;
      set.figure?.element.remove();
      // "Coach spento" resta scritto sulla serie dove è successo.
      const justOff = coachSpent(state) && !set.off;
      const previous = set;
      set = newSet();
      set.off = justOff && previous.coach !== null;
      set.guideFrom = workoutElapsedMs;
    }
    const spent = coachSpent(state);
    if (state.status === 'finished' || spent) off();
    const wanted = state.status === 'running' && phase !== null && !spent;
    // Dopo una pausa o in una serie nuova l'attesa di un'analisi riparte.
    if (wanted && !expecting) analysedAt = deps.now();
    expecting = wanted;
    if (wanted && !set.coach) set.coach = createCoach(current(snapshot).coachId);
    if (wanted) void video?.play()?.catch(() => {});
    if (wanted && phase === 'waiting' && !set.introduced && !failure) {
      set.introduced = true;
      const { coachId, exercise } = current(snapshot);
      const reps = repsLeft(state)!;
      const intro = `${exercise.spokenName}, ${text.times(reps)}. ${text.PLACE[coachId]}`;
      set.message = text.PLACE[coachId];
      sayWhole(set.announce(deps.now(), intro)!);
    }
    render(snapshot);
  }

  /** La posizione: che cosa manca, scritto e detto. */
  function waiting(now: number, step: CoachStep): void {
    const advice = step.advice === FRAMING_OK ? text.STILL : step.advice;
    set.message = set.steady(now, advice);
    // Scritta subito, detta quando la presentazione è finita.
    if (held(now)) return;
    const spoken = set.announce(now, set.message);
    if (spoken) say(spoken);
  }

  function ready(points: Frame): void {
    const snapshot = runner!.getSnapshot();
    set.since = set.guideFrom = snapshot.workoutElapsedMs;
    const speak = current(snapshot).id === 'affondi-sul-posto' ? text.GO_STEP : 'Via';
    feedback!.cue?.({ sound: 'go', vibrate: 'long', speak });
    if (points) show(points);
  }

  const videoSize = () => ({ w: video!.videoWidth, h: video!.videoHeight });

  function show(points: NonNullable<Frame>): void {
    const size = { w: video!.videoWidth, h: video!.videoHeight };
    const floor = current(runner!.getSnapshot()).coachId === 'flessioni';
    set.figure = createFigureView(points, size, floor);
    slot?.append(set.figure.element);
  }

  /** La serie aperta: fuori dall'inquadratura, avvisi e promemoria. */
  function counting(now: number, points: Frame, step: CoachStep): void {
    const { state, workoutElapsedMs } = runner!.getSnapshot();
    if (set.figure) set.figure.push(now, points, videoSize());
    else if (points) show(points);
    if (step.out !== set.out) {
      set.out = step.out;
      if (step.out) {
        set.holdUntil = 0;
        say([text.OUT_SAID, set.side && text.MOVE[set.side]].join(' ').trim());
      } else {
        // Gli 8 s ripartono dal rientro: il tempo fuori non conta.
        set.since = workoutElapsedMs;
        say(text.SEEN_AGAIN);
      }
    }
    // Fuori dall'inquadratura l'avviso contraddirebbe lo schermo.
    if (set.out) set.warning = createSteady(1000);
    set.warned = set.out ? '' : set.warning(now, step.warning || ' ').trim();
    if (!set.warned) set.warnSaid = '';
    else if (set.warned !== set.warnSaid && !held(now)) say((set.warnSaid = set.warned));
    const { reps } = state.coach!;
    if (reps !== set.reps) [set.reps, set.since] = [reps, workoutElapsedMs];
    if (!set.out && set.reminded !== reps && workoutElapsedMs - set.since >= REMIND_MS) {
      set.reminded = reps;
      say(text.missing(repsLeft(state)!));
    }
  }

  function onPose(points: Frame): void {
    analysedAt = deps.now();
    if (!expecting || !video) return;
    const now = deps.now();
    const before = runner!.getSnapshot();
    const size = { w: video.videoWidth, h: video.videoHeight };
    const step = set.coach!.push(sentAt, points, size, now);
    if (step.restart) client?.restart();
    // Il lato resta per chi esce del tutto; si dimentica quando torna dentro.
    if (points) set.side = step.edge;
    set.edge = step.edge;
    const wasWaiting = coachPhase(before.state) === 'waiting';
    if (step.input) runner![step.input]();
    // Con l'ultima ripetizione la serie è chiusa: il segmento dopo non è mai già aperto.
    const phase = coachPhase(runner!.getSnapshot().state);
    if (phase === 'waiting') waiting(now, step);
    else if (phase === 'set') {
      if (wasWaiting) ready(points);
      else counting(now, points, step);
    }
    if (step.input === 'coachRep') {
      report.counted = true;
      if (coachIdOf(before.segment!.exerciseId!) === 'affondi') report.lunges = true;
    }
    render(runner!.getSnapshot());
  }

  function loop(): void {
    frame = deps.requestFrame(loop);
    if (!expecting) return;
    const now = deps.now();
    if (failure || now - analysedAt >= STALL_MS) {
      // In pausa il motore lo ignora: qui si arriva solo in esecuzione, quindi si ripete.
      runner!.coachGiveUp();
      // Dopo la frase del motore, che altrimenti la taglierebbe.
      if (failure) {
        const spent = coachSpent(runner!.getSnapshot().state);
        say(`${text.FAULT[failure]} ${spent ? text.OFF : TIMED_PHRASE}`);
      }
      return;
    }
    set.figure?.draw(now);
    if (!client || client.busy || !video || video.readyState < 2) return;
    if (video.currentTime === videoTime) return;
    videoTime = video.currentTime;
    sentAt = now;
    client.send(video);
  }

  async function start(onProgress: (step: Preparing) => void): Promise<void> {
    const check = () => {
      if (disposed) throw new CoachFailed('camera');
    };
    onProgress({ stage: 'camera' });
    try {
      stream = await deps.camera();
    } catch (error) {
      const kind = cameraErrorKind(error);
      throw new CoachFailed(kind === 'other' ? 'camera' : kind, { cause: error });
    }
    check();
    for (const track of stream.getTracks()) track.addEventListener('ended', () => fault('lost'));
    video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.className = 'coach-source';
    video.setAttribute('aria-hidden', 'true');
    video.srcObject = stream;
    document.body.append(video);
    await video.play();
    try {
      // Con i file già pronti non si parla di scaricamento.
      const cached = (await deps.store.state()) === 'ready';
      // Annullato nel frattempo: non si inizia a scaricare.
      check();
      await deps.store.download((received, total) => {
        if (!cached) onProgress({ stage: 'download', received, total });
      });
      const files = await deps.store.read();
      check();
      onProgress({ stage: 'load' });
      client = deps.client(files!, { pose: onPose, error: () => fault('detector') });
      await client.ready;
    } catch (error) {
      if (error instanceof CoachFailed) throw error;
      if (error instanceof CoachError && error.kind !== 'cancelled') {
        throw new CoachFailed(error.kind, { cause: error });
      }
      throw new CoachFailed('detector', { cause: error });
    }
    check();
    if (failure) throw new CoachFailed(failure);
  }

  return {
    async prepare(onProgress) {
      try {
        await start(onProgress);
      } catch (error) {
        off();
        throw error instanceof CoachFailed ? error : new CoachFailed('camera', { cause: error });
      }
    },
    bind(next, signals, lookup) {
      [runner, feedback, exerciseOf] = [next, signals, lookup];
      run = -1;
      expecting = false;
      const unsubscribe = next.subscribe(sync);
      sync();
      loop();
      return () => {
        unsubscribe();
        if (frame !== null) deps.cancelFrame(frame);
        frame = null;
      };
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getView: () => view,
    stream: () => stream,
    setSlot(element) {
      slot = element;
      if (set.figure) slot?.append(set.figure.element);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (frame !== null) deps.cancelFrame(frame);
      frame = null;
      void deps.store.cancel().catch(() => {});
      off();
    },
  };
}
