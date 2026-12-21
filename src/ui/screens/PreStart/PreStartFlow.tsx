import { useState } from 'react';
import { flushSync } from 'react-dom';
import type { Exercise, Workout } from '../../../domain/model/types';
import type { Feedback } from '../../../feedback';
import type { HistoryRepo } from '../../../storage';
import { WorkoutSession } from '../Workout';
import { PreStartScreen } from './PreStartScreen';

export interface PreStartFlowProps {
  /** Già validato. */
  workout: Workout;
  exerciseOf: (id: string) => Exercise;
  history: HistoryRepo;
  feedback: Feedback;
  /** Ritorno alla home. */
  onExit: () => void;
}

/** Prima della partenza, poi allenamento. Le modifiche valgono solo per questa volta. */
export function PreStartFlow({
  workout,
  exerciseOf,
  history,
  feedback,
  onExit,
}: PreStartFlowProps) {
  const [edited, setEdited] = useState(workout);
  const [started, setStarted] = useState(false);
  const [reducedMotion] = useState(
    () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
  );

  if (started) {
    return (
      <WorkoutSession
        workout={edited}
        exerciseOf={exerciseOf}
        history={history}
        feedback={feedback}
        onExit={onExit}
        autoStart
      />
    );
  }
  return (
    <PreStartScreen
      workout={edited}
      exerciseOf={exerciseOf}
      onChange={setEdited}
      // `flushSync`: la sessione nasce e chiama `start` dentro il tocco su "Inizia",
      // prima che il gestore finisca (REQ-PRE-04, architettura §9).
      onStart={() => flushSync(() => setStarted(true))}
      onExit={onExit}
      reducedMotion={reducedMotion}
    />
  );
}
