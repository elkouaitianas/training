import { useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { Exercise, Workout } from '../../../domain/model/types';
import type { Feedback } from '../../../feedback';
import type { HistoryRepo } from '../../../storage';
import { prefersReducedMotion, WorkoutSession, type BackHandler } from '../Workout';
import { PreStartScreen } from './PreStartScreen';

export interface PreStartFlowProps {
  /** Già validato. */
  workout: Workout;
  exerciseOf: (id: string) => Exercise;
  history: HistoryRepo;
  feedback: Feedback;
  /** Ritorno alla home. */
  onExit: () => void;
  /** Il workout è partito. Chiamata dentro il tocco su "Inizia". */
  onStart?: () => void;
  /** La sessione vi scrive che cosa fa il tasto Indietro. */
  backRef?: RefObject<BackHandler | null>;
  /**
   * Parte subito, senza la schermata dei dettagli ("Inizia" della Home). Vale solo al montaggio,
   * che deve avvenire dentro il tocco (`flushSync`).
   */
  direct?: boolean;
}

/** Prima della partenza, poi allenamento. Le modifiche valgono solo per questa volta. */
export function PreStartFlow({
  workout,
  exerciseOf,
  history,
  feedback,
  onExit,
  onStart,
  backRef,
  direct = false,
}: PreStartFlowProps) {
  const [edited, setEdited] = useState(workout);
  const [started, setStarted] = useState(direct);
  const [reducedMotion] = useState(prefersReducedMotion);

  if (started) {
    return (
      <WorkoutSession
        workout={edited}
        exerciseOf={exerciseOf}
        history={history}
        feedback={feedback}
        onExit={onExit}
        autoStart
        backRef={backRef}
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
      onStart={() => {
        flushSync(() => setStarted(true));
        onStart?.();
      }}
      onExit={onExit}
      reducedMotion={reducedMotion}
    />
  );
}
