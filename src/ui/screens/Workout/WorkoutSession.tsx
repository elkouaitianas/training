import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react';
import type { Tip } from '../../../content';
import { weekOf, type Week } from '../../../domain/history';
import type { Exercise, Workout } from '../../../domain/model/types';
import type { Feedback } from '../../../feedback';
import { defaultRunnerDeps, useWorkoutRunner } from '../../../runner';
import type { HistoryRepo } from '../../../storage';
import { COUNTED_IDS } from '../Coach/ids';
import type { CoachSession } from '../Coach/types';
import { PauseScreen } from '../Pause';
import { RESUME_MS, ResumeScreen, RunScreen } from '../Run';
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
/** Un avvio più breve, senza esercizi completati, non lascia traccia (REQ-HIST-01). */
const ENTRY_AFTER_MS = 60_000;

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
  /** Id della voce di storico di questa sessione; null finché non nasce. */
  const entry = useRef<Promise<number> | null>(null);
  /** Ora della partenza: la data della voce, anche se nasce dopo. */
  const startedAt = useRef<number | null>(null);
  /** Scritture in coda, una alla volta: l'ultima richiesta è l'ultima scritta. */
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  /** Cambia quando serve salvare. */
  const savedMark = useRef('running 0 0');
  const [week, setWeek] = useState<Week | null>(null);

  /** Tempo passato del conto dopo "Riprendi"; `null`: nessun conto (D-101). */
  const [resumeMs, setResumeMs] = useState<number | null>(null);
  const counting = resumeMs !== null;
  /** Il segnale del conto alla rovescia di sempre, con le impostazioni attuali. */
  const tick = useCallback(() => feedback.cue?.({ sound: 'tick', vibrate: 'short' }), [feedback]);

  // Il conto: il motore resta in pausa, quindi nessun tempo passa e lo storico non cambia.
  useEffect(() => {
    if (!counting) return;
    const from = deps.clock.now();
    let second = RESUME_MS / 1000;
    let frame: number | null = null;
    const step = () => {
      frame = null;
      const passed = deps.clock.now() - from;
      if (passed >= RESUME_MS) {
        setResumeMs(null);
        actions.resume();
        return;
      }
      const left = Math.ceil((RESUME_MS - passed) / 1000);
      if (left < second) {
        second = left;
        tick();
      }
      setResumeMs(passed);
      frame = deps.requestFrame(step);
    };
    frame = deps.requestFrame(step);
    // In background il conto si annulla: al ritorno c'è la pausa (REQ-RUN-14).
    const unwatch = deps.onVisibilityChange((hidden) => {
      if (hidden) setResumeMs(null);
    });
    return () => {
      if (frame !== null) deps.cancelFrame(frame);
      unwatch();
    };
  }, [counting, deps, actions, tick]);

  /** "Riprendi": durante un esercizio prima il conto, nelle altre fasi subito. */
  function resume() {
    if (snapshot.segment!.kind !== 'exercise') return actions.resume();
    // Nello stesso tocco: dopo il background l'audio riparte solo così.
    void feedback.unlock();
    tick();
    setResumeMs(0);
  }

  useEffect(() => {
    // `start` non fa nulla se il runner è già partito.
    if (autoStart) actions.start();
  }, [autoStart, actions]);

  // Indietro durante l'allenamento mette in pausa e non chiude (REQ-RUN-09, D-023).
  useEffect(() => {
    if (!backRef) return;
    backRef.current = () => {
      if (status === 'finished') return false;
      // Durante il conto il motore è già in pausa: si annulla il conto.
      setResumeMs(null);
      actions.pause();
      return true;
    };
    return () => {
      backRef.current = null;
    };
  }, [backRef, status, actions]);

  useEffect(() => {
    if (status === 'idle' || startedAt.current !== null) return;
    startedAt.current = Date.now();
    onStarted?.();
  }, [status, onStarted]);

  // La voce nasce dopo 1 minuto, al primo esercizio completato o alla fine completa; poi si
  // salva a ogni cambio di passo, a ogni pausa, ogni 5 s di tempo attivo e alla fine
  // (REQ-HIST-01). La pagina può chiudersi in ogni momento: la voce resta "Interrotto" con la
  // durata raggiunta. Gli errori dello storico non fermano l'allenamento.
  useEffect(() => {
    if (status === 'idle') return;
    const mark = `${status} ${index} ${Math.floor(snapshot.workoutElapsedMs / SAVE_EVERY_MS)}`;
    if (mark === savedMark.current) return;
    savedMark.current = mark;
    const result = summarize(timeline, snapshot);
    const added = entry.current;
    if (added) {
      writes.current = writes.current
        .then(async () => history.finish(await added, result))
        .catch(ignore);
      return;
    }
    const { completed, exercisesCompleted, durationMs } = result;
    if (!completed && exercisesCompleted === 0 && durationMs < ENTRY_AFTER_MS) return;
    const created = {
      workoutId: workout.id,
      workoutName: workout.name,
      startedAt: startedAt.current!,
      ...result,
    };
    entry.current = Promise.resolve().then(() => history.add(created));
    entry.current.catch(ignore);
  }, [status, index, snapshot, timeline, history, workout]);

  // La settimana si legge dopo l'ultima scrittura: comprende questo allenamento (REQ-RUN-15).
  // Senza voce, o se lo storico non si legge, non si mostra.
  const finished = status === 'finished';
  useEffect(() => {
    if (!finished || !entry.current) return;
    let current = true;
    Promise.all([entry.current, writes.current])
      .then(async ([id]) => {
        const all = await history.list();
        const mine = all.find((e) => e.id === id);
        // La settimana è quella della partenza, anche se finisce dopo la mezzanotte di domenica.
        if (current && mine) setWeek(weekOf(all, mine.startedAt));
      })
      .catch(ignore);
    return () => {
      current = false;
    };
  }, [finished, history]);

  if (summary) {
    return (
      <SummaryScreen
        name={workout.name}
        summary={summary}
        week={week}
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
    if (resumeMs !== null) {
      return (
        <ResumeScreen
          snapshot={snapshot}
          exerciseOf={exerciseOf}
          elapsedMs={resumeMs}
          onPause={() => setResumeMs(null)}
          reducedMotion={reducedMotion}
        />
      );
    }
    return (
      <PauseScreen
        snapshot={snapshot}
        exerciseOf={exerciseOf}
        onResume={resume}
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
