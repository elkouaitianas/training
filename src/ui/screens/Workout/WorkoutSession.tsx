import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { Exercise, Workout } from '../../../domain/model/types';
import type { Feedback } from '../../../feedback';
import { defaultRunnerDeps, useWorkoutRunner } from '../../../runner';
import type { HistoryRepo } from '../../../storage';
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
}

/** Vero: l'allenamento è in corso e la schermata resta. Falso: si può uscire. */
export type BackHandler = () => boolean;

const ignore = () => undefined;

/** Un allenamento: esecuzione, pausa, riepilogo e voce nello storico. */
export function WorkoutSession({
  workout,
  exerciseOf,
  history,
  feedback,
  onExit,
  autoStart,
  backRef,
}: WorkoutSessionProps) {
  // Timeline e dipendenze nascono una volta sola per sessione (T-404, decisione 1).
  const [timeline] = useState(() => timelineOf(workout, exerciseOf));
  const [deps] = useState(() => defaultRunnerDeps(feedback));
  const [reducedMotion] = useState(prefersReducedMotion);
  const { snapshot, actions } = useWorkoutRunner(timeline, deps);
  const { status } = snapshot.state;
  const summary = useMemo(
    () => (status === 'finished' ? summarize(timeline, snapshot) : null),
    [status, timeline, snapshot],
  );
  /** Id della voce di storico di questa sessione. */
  const entry = useRef<Promise<number> | null>(null);
  const saved = useRef(false);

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
  }, [status, history, workout]);

  useEffect(() => {
    if (!summary || saved.current) return;
    saved.current = true;
    entry.current?.then((id) => history.finish(id, summary)).catch(ignore);
  }, [summary, history]);

  if (summary) return <SummaryScreen summary={summary} onExit={onExit} />;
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
  return (
    <RunScreen
      snapshot={snapshot}
      exerciseOf={exerciseOf}
      onPause={actions.pause}
      onSkip={actions.skip}
      onCompleteReps={actions.completeReps}
      reducedMotion={reducedMotion}
    />
  );
}
