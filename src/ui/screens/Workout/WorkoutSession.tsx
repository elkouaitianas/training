import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import type { Tip } from '../../../content';
import type { Exercise, Workout } from '../../../domain/model/types';
import type { Feedback } from '../../../feedback';
import { defaultRunnerDeps, useWorkoutRunner } from '../../../runner';
import type { HistoryRepo } from '../../../storage';
import { COUNTED_IDS } from '../Coach/ids';
import type { CoachSession } from '../Coach/types';
import { PauseScreen } from '../Pause';
import { RunScreen } from '../Run';
import { SummaryScreen } from '../Summary';
import { prefersReducedMotion, timelineOf } from './session';
import { summarize } from './summary';

export interface WorkoutSessionProps {
  /** Già validato. */
  workout: Workout;
  exerciseOf: (id: string) => Exercise;
  history: HistoryRepo;
  feedback: Feedback;
  /** Ritorno alla home (T-501). */
  onExit: () => void;
  /** Il genitore monta la sessione nel tocco su "Inizia" (T-503): il workout parte subito. */
  autoStart: boolean;
  /** Tasto Indietro di Android: la sessione scrive qui la sua risposta. */
  backRef?: RefObject<BackHandler | null> | undefined;
  /** Consiglio per questa partenza (REQ-TIP-02): vale quello del montaggio. */
  tip?: Tip | null | undefined;
  /** L'allenamento è partito: chiamata una volta sola. */
  onStarted?: (() => void) | undefined;
  /** Il Coach acceso e pronto (T-935). Vale quello del montaggio. */
  coach?: CoachSession | undefined;
}

/** Vero: l'allenamento è in corso e la schermata resta. Falso: si può uscire. */
export type BackHandler = () => boolean;

const ignore = () => undefined;
const noView = () => null;
const noSubscribe = () => ignore;

/** Tempo attivo massimo tra due salvataggi nello storico. */
const SAVE_EVERY_MS = 5000;

/** Un allenamento: esecuzione, pausa, riepilogo e voce nello storico. */
export function WorkoutSession({
  workout,
  exerciseOf,
  history,
  feedback,
  onExit,
  autoStart,
  backRef,
  tip = null,
  onStarted,
  coach,
}: WorkoutSessionProps) {
  // Timeline e dipendenze nascono una volta sola per sessione (T-404, decisione 1).
  const [timeline] = useState(() => timelineOf(workout, exerciseOf));
  const [deps] = useState(() => defaultRunnerDeps(feedback));
  const [reducedMotion] = useState(prefersReducedMotion);
  // La frase non cambia durante l'allenamento; chiusa, resta chiusa anche dopo la pausa.
  const [card] = useState(tip);
  const [tipClosedAt, setTipClosedAt] = useState<number | null>(null);
  const [guide] = useState(() => coach);
  const [lookup] = useState(() => exerciseOf);
  const { snapshot, actions, runner } = useWorkoutRunner(timeline, deps, guide && COUNTED_IDS);
  const view = useSyncExternalStore(guide?.subscribe ?? noSubscribe, guide?.getView ?? noView);
  // Prima della partenza: il Coach deve vedere il primo segmento.
  useEffect(() => guide?.bind(runner, feedback, lookup), [guide, runner, feedback, lookup]);
  const { status, index } = snapshot.state;
  const summary = useMemo(
    () => (status === 'finished' ? summarize(timeline, snapshot) : null),
    [status, timeline, snapshot],
  );
  /** Id della voce di storico di questa sessione. */
  const entry = useRef<Promise<number> | null>(null);
  /** Scritture in coda, una alla volta: l'ultima richiesta è l'ultima scritta. */
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  /** Cambia quando serve salvare. All'avvio coincide con la voce appena creata. */
  const savedMark = useRef('running 0 0');

  useEffect(() => {
    // `start` non fa nulla se il runner è già partito.
    if (autoStart) actions.start();
  }, [autoStart, actions]);

  // Indietro durante l'allenamento mette in pausa e non chiude (REQ-RUN-09, D-023).
  useEffect(() => {
    if (!backRef) return;
    backRef.current = () => {
      if (status === 'finished') return false;
      actions.pause();
      return true;
    };
    return () => {
      backRef.current = null;
    };
  }, [backRef, status, actions]);

  // Gli errori dello storico non fermano l'allenamento (REQ-HIST-01).
  useEffect(() => {
    if (status === 'idle' || entry.current) return;
    entry.current = Promise.resolve().then(() =>
      history.add({
        workoutId: workout.id,
        workoutName: workout.name,
        startedAt: Date.now(),
        durationMs: 0,
        completed: false,
        roundsCompleted: 0,
        exercisesCompleted: 0,
      }),
    );
    entry.current.catch(ignore);
    onStarted?.();
  }, [status, history, workout, onStarted]);

  // Salva a ogni cambio di passo, a ogni pausa, ogni 5 s di tempo attivo e alla fine (REQ-HIST-01).
  // La pagina può chiudersi in ogni momento: la voce resta "Interrotto" con la durata raggiunta.
  useEffect(() => {
    const added = entry.current;
    if (!added) return;
    const mark = `${status} ${index} ${Math.floor(snapshot.workoutElapsedMs / SAVE_EVERY_MS)}`;
    if (mark === savedMark.current) return;
    savedMark.current = mark;
    const result = summarize(timeline, snapshot);
    writes.current = writes.current
      .then(async () => history.finish(await added, result))
      .catch(ignore);
  }, [status, index, snapshot, timeline, history]);

  if (summary) {
    return (
      <SummaryScreen
        summary={summary}
        onExit={onExit}
        coach={
          view
            ? {
                incomplete: snapshot.state.coach?.incomplete.length ?? 0,
                counted: view.counted,
                lunges: view.lunges,
              }
            : undefined
        }
      />
    );
  }
  if (status === 'paused') {
    return (
      <PauseScreen
        snapshot={snapshot}
        exerciseOf={exerciseOf}
        onResume={actions.resume}
        onRestart={actions.restartSegment}
        onSkip={actions.skip}
        onEnd={actions.end}
      />
    );
  }
  const Mirror = guide?.Mirror as CoachSession['Mirror'];
  const mirror = view?.mirror;
  return (
    <RunScreen
      coach={
        view
          ? {
              hint: view.hint,
              edge: view.edge,
              guideFromMs: view.guideFromMs,
              slot: view.sagoma ? guide!.setSlot : null,
              mirror: mirror
                ? (parts) => (
                    <Mirror
                      {...parts}
                      stream={guide!.stream()}
                      message={mirror.message}
                      exercise={exerciseOf(snapshot.segment!.exerciseId!)}
                      reducedMotion={reducedMotion}
                    />
                  )
                : null,
            }
          : undefined
      }
      snapshot={snapshot}
      exerciseOf={exerciseOf}
      onPause={actions.pause}
      onSkip={actions.skip}
      onCompleteReps={actions.completeReps}
      reducedMotion={reducedMotion}
      tip={card}
      tipClosedAt={tipClosedAt}
      onCloseTip={() => setTipClosedAt(snapshot.workoutElapsedMs)}
    />
  );
}
