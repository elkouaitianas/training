import type { Segment } from '../domain/compiler';
import {
  coachGiveUp as engineCoachGiveUp,
  coachLost as engineCoachLost,
  coachPhase,
  coachReady as engineCoachReady,
  coachRep as engineCoachRep,
  coachSpent,
  coachStill as engineCoachStill,
  completeReps as engineCompleteReps,
  createEngine,
  currentRound,
  currentSegment,
  end as engineEnd,
  pause as enginePause,
  remainingMs,
  restartSegment as engineRestartSegment,
  resume as engineResume,
  segmentProgress,
  skip as engineSkip,
  start as engineStart,
  tick,
  workoutElapsedMs,
  type EngineState,
  type Result,
} from '../domain/engine';
import type { CueContext, Feedback } from '../feedback';
import {
  createFullscreen,
  createWakeLock,
  onVisibilityChange,
  systemClock,
  type Clock,
  type FullscreenController,
  type WakeLockController,
} from '../platform';

/** Timeline prodotta da `compile`. */
export type Timeline = Segment[];

export interface RunnerDeps {
  clock: Clock;
  feedback: Feedback;
  wakeLock: WakeLockController;
  fullscreen: FullscreenController;
  onVisibilityChange: (cb: (hidden: boolean) => void) => () => void;
  /** Produzione: requestAnimationFrame. */
  requestFrame: (cb: () => void) => number;
  /** Produzione: cancelAnimationFrame. */
  cancelFrame: (id: number) => void;
}

export interface RunnerSnapshot {
  state: EngineState;
  segment: Segment | null;
  remainingMs: number;
  segmentProgress: number;
  workoutElapsedMs: number;
  currentRound: number;
  /** Cresce a ogni (ri)partenza di un segmento, anche con lo stesso indice. */
  segmentRun?: number;
}

export interface Runner {
  /** Da chiamare dentro il tocco su "Inizia" (architettura §9). */
  start(): void;
  pause(): void;
  resume(): void;
  skip(): void;
  restartSegment(): void;
  completeReps(): void;
  /** Coach: la persona è in posizione. Senza esercizi contati i metodi coach* non fanno nulla. */
  coachReady(): void;
  /** Coach: una ripetizione contata. */
  coachRep(): void;
  /** Coach: persona ferma da 5 s (si può ripetere). */
  coachStill(): void;
  /** Coach: persona persa. */
  coachLost(): void;
  /** Coach: rinuncia, la serie va a tempo. */
  coachGiveUp(): void;
  end(): void;
  /** Stesso oggetto finché nulla cambia (per useSyncExternalStore). */
  getSnapshot(): RunnerSnapshot;
  subscribe(listener: () => void): () => void;
  dispose(): void;
}

/** Esegue una chiamata di piattaforma. Un errore, anche asincrono, non ferma il workout. */
function guard(call: () => Promise<void>): void {
  try {
    call().catch(() => undefined);
  } catch {
    // ignorato: il workout continua
  }
}

/** Esegue una chiamata sincrona dei segnali. Un errore non ferma il workout. */
function guardSync(call: () => void): void {
  try {
    call();
  } catch {
    // ignorato: un errore di suono o voce non ferma il cronometro
  }
}

export function createRunner(
  timeline: Timeline,
  deps: RunnerDeps,
  /** Id degli esercizi contati dal Coach. */
  counted: readonly string[] = [],
): Runner {
  let state = createEngine(timeline, counted);
  let lastNow = Number.NEGATIVE_INFINITY;
  let frameId: number | null = null;
  let disposed = false;
  let released = false;
  const listeners = new Set<() => void>();
  /** Nel segmento corrente si è detto il passaggio a tempo: la prima parola del conto tace. */
  let announced = false;
  let segmentRun = 0;

  /** Orologio monotono: il tempo non torna mai indietro (il motore lo presuppone). */
  function readNow(): number {
    lastNow = Math.max(lastNow, deps.clock.now());
    return lastNow;
  }

  function buildSnapshot(now: number): RunnerSnapshot {
    return {
      state,
      segment: currentSegment(state),
      remainingMs: remainingMs(state, now),
      segmentProgress: segmentProgress(state, now),
      workoutElapsedMs: workoutElapsedMs(state, now),
      currentRound: currentRound(state),
      segmentRun,
    };
  }

  let snapshot = buildSnapshot(0);

  /** Che cosa dire in più sul Coach per gli eventi appena nati; senza Coach niente. */
  function cueContext(events: Result['events']): CueContext | null {
    const coach = state.coach;
    if (!coach) return null;
    if (coachPhase(state) === 'waiting') return { waiting: true };
    const last = [...events].reverse().find((e) => e.type === 'SEGMENT_STARTED');
    if (!last || coachSpent(state)) return null;
    const { kind, exerciseId, target } = last.segment;
    if (kind !== 'countdown' && kind !== 'transition') return null;
    const tracked = 'reps' in target! && coach.counted.includes(exerciseId!);
    return tracked ? null : { untracked: true };
  }

  /**
   * Il conto delle ripetizioni segue lo stesso tempo della figura e del numero.
   * In attesa del Coach la voce tace; così la prima ripetizione dopo l'annuncio di un passaggio
   * a tempo, per non interrompere la frase.
   */
  function followRhythm({ segment, remainingMs: remaining }: RunnerSnapshot): void {
    const elapsedMs = segment ? segment.durationMs - remaining : 0;
    const muted =
      coachPhase(state) === 'waiting' ||
      // A fine allenamento non c'è un segmento: la voce va zittita lo stesso.
      (announced &&
        !!segment &&
        elapsedMs < segment.durationMs / (segment.target as { reps: number }).reps);
    deps.feedback.follow?.({
      status: state.status,
      index: state.index,
      segment: muted ? null : segment,
      elapsedMs,
      ...(coachPhase(state) === 'set' && { counted: true }),
    });
  }

  function releaseResources(): void {
    guard(() => deps.wakeLock.release());
    guard(() => deps.fullscreen.exit());
  }

  function scheduleFrame(): void {
    if (frameId !== null) return;
    frameId = deps.requestFrame(onFrame);
  }

  function cancelScheduledFrame(): void {
    if (frameId === null) return;
    deps.cancelFrame(frameId);
    frameId = null;
  }

  /** Applica l'esito di una funzione del motore: eventi, snapshot, iscritti, ciclo. */
  function apply(step: (s: EngineState, now: number) => Result): void {
    const now = readNow();
    const result = step(state, now);
    const changed = result.state !== state;
    state = result.state;
    const started = result.events.filter((e) => e.type === 'SEGMENT_STARTED').length;
    segmentRun += started;
    if (started > 0) {
      announced = result.events.some((e) => e.type === 'COACH_TIMED' || e.type === 'COACH_OFF');
    }
    if (result.events.length > 0) {
      const context = cueContext(result.events);
      guardSync(() =>
        context
          ? deps.feedback.handle(result.events, context)
          : deps.feedback.handle(result.events),
      );
    }
    if (state.status === 'finished' && !released) {
      released = true;
      stopWatchingVisibility();
      releaseResources();
    }
    if (state.status === 'running') scheduleFrame();
    else cancelScheduledFrame();
    // In running lo snapshot segue il tempo; negli altri stati cambia solo con lo stato.
    if (changed || state.status === 'running') {
      snapshot = buildSnapshot(now);
      guardSync(() => followRhythm(snapshot));
      for (const listener of [...listeners]) listener();
    }
  }

  function onFrame(): void {
    frameId = null;
    if (disposed) return;
    apply(tick);
  }

  const action = (step: (s: EngineState, now: number) => Result) => (): void => {
    if (disposed) return;
    apply(step);
  };

  /** Iscrizione alla visibilità: nasce al primo `start()` (precisazione PM). */
  let unsubscribeVisibility: (() => void) | null = null;

  function stopWatchingVisibility(): void {
    unsubscribeVisibility?.();
    unsubscribeVisibility = null;
  }

  function watchVisibility(): void {
    unsubscribeVisibility = deps.onVisibilityChange((hidden) => {
      if (disposed) return;
      if (hidden && state.status === 'running') apply(enginePause);
    });
  }

  return {
    start() {
      if (disposed || state.status !== 'idle') return;
      // Nello stesso tocco, prima di ogni attesa (vincolo dei browser, architettura §9).
      guard(() => deps.feedback.unlock());
      guard(() => deps.fullscreen.enter());
      guard(() => deps.wakeLock.acquire());
      watchVisibility();
      apply(engineStart);
    },
    pause: action(enginePause),
    resume: action(engineResume),
    skip: action(engineSkip),
    restartSegment: action(engineRestartSegment),
    completeReps: action(engineCompleteReps),
    coachReady: action(engineCoachReady),
    coachRep: action(engineCoachRep),
    coachStill: action(engineCoachStill),
    coachLost: action(engineCoachLost),
    coachGiveUp: action(engineCoachGiveUp),
    end: action(engineEnd),
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelScheduledFrame();
      stopWatchingVisibility();
      releaseResources();
      guardSync(() => deps.feedback.stop());
      listeners.clear();
    },
  };
}

/** Dipendenze di produzione. */
export function defaultRunnerDeps(feedback: Feedback): RunnerDeps {
  return {
    clock: systemClock,
    feedback,
    wakeLock: createWakeLock(),
    fullscreen: createFullscreen(),
    onVisibilityChange: (cb) => onVisibilityChange(cb),
    requestFrame: (cb) => requestAnimationFrame(cb),
    cancelFrame: (id) => cancelAnimationFrame(id),
  };
}
