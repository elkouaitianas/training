import { useEffect, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { Tip } from '../../../content';
import type { Catalog, Exercise, Level, Workout } from '../../../domain/model/types';
import type { Feedback } from '../../../feedback';
import type { HistoryRepo } from '../../../storage';
import { prefersReducedMotion, WorkoutSession, type BackHandler } from '../Workout';
import { LEVEL_NAMES } from '../../components';
import { coachOffered } from '../Coach/ids';
import type { CoachSession } from '../Coach/types';
import { CoachSwitch, useCoachSwitch } from './coachSwitch';
import { applyEdits, NO_EDITS, recordEdits } from './params';
import { PreStartScreen } from './PreStartScreen';

/** Livello e scelte dell'utente, salvati fuori. */
export interface Personal {
  catalog: Catalog;
  level: Level;
  chosen: readonly string[];
  onLevel: (level: Level) => void;
  onChosen: (chosen: string[]) => void;
  /** Il pannello del livello è una voce di cronologia. */
  sheetOpen: boolean;
  onOpenSheet: () => void;
  onCloseSheet: () => void;
}

export interface PreStartFlowProps {
  /** Già validato e adattato a livello e scelte. */
  workout: Workout;
  /** Senza: niente livello e varianti (pagine di prova). */
  personal?: Personal;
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
  /** Per la sessione: il consiglio di questa partenza e l'avviso che è partita. */
  tip?: Tip | null;
  onStarted?: () => void;
  /** Questo dispositivo può accendere il Coach (T-935). */
  coach?: boolean;
  /** Solo per le prove. */
  loadCoach?: Parameters<typeof useCoachSwitch>[0];
}

/**
 * Prima della partenza, poi allenamento. Giri, riposi e quantità cambiati a mano valgono solo
 * per questa volta.
 */
export function PreStartFlow({
  workout,
  personal,
  exerciseOf,
  history,
  feedback,
  onExit,
  onStart,
  backRef,
  direct = false,
  tip,
  onStarted,
  coach = false,
  loadCoach,
}: PreStartFlowProps) {
  const [edits, setEdits] = useState(NO_EDITS);
  const [notice, setNotice] = useState('');
  /** Il workout partito: da qui non cambia più. */
  const [running, setRunning] = useState<{ workout: Workout; coach?: CoachSession } | null>(
    direct ? { workout } : null,
  );
  const [reducedMotion] = useState(prefersReducedMotion);
  const edited = applyEdits(workout, edits);
  const coachSwitch = useCoachSwitch(loadCoach);
  const offered = coach && coachOffered(edited);
  // Un altro livello toglie l'interruttore: il Coach si spegne.
  const { status, turnOff } = coachSwitch;
  useEffect(() => {
    if (!offered && status !== 'off') turnOff();
  }, [offered, status, turnOff]);

  if (running) {
    return (
      <WorkoutSession
        workout={running.workout}
        coach={running.coach}
        exerciseOf={exerciseOf}
        history={history}
        feedback={feedback}
        onExit={onExit}
        autoStart
        backRef={backRef}
        tip={tip}
        onStarted={onStarted}
      />
    );
  }
  return (
    <PreStartScreen
      workout={edited}
      exerciseOf={exerciseOf}
      coach={
        offered
          ? {
              control: <CoachSwitch {...coachSwitch} />,
              on: status !== 'off',
              preparing: status === 'preparing',
            }
          : undefined
      }
      onChange={(next) => {
        setNotice('');
        setEdits(recordEdits(edits, workout, edited, next));
      }}
      notice={notice}
      personal={
        personal && {
          ...personal,
          // D-076: tornano le quantità del nuovo livello. Giri e riposi restano.
          onLevel: (level) => {
            setNotice(
              Object.keys(edits.amounts).length
                ? `Quantità riportate ai valori del livello ${LEVEL_NAMES[level]}.`
                : '',
            );
            setEdits({ ...edits, amounts: {} });
            personal.onLevel(level);
          },
          onChosen: (chosen) => {
            setNotice('');
            personal.onChosen(chosen);
          },
        }
      }
      // `flushSync`: la sessione nasce e chiama `start` dentro il tocco su "Inizia",
      // prima che il gestore finisca (REQ-PRE-04, architettura §9).
      onStart={() => {
        const ready = offered ? coachSwitch.ready() : undefined;
        flushSync(() => setRunning({ workout: edited, ...(ready && { coach: ready }) }));
        onStart?.();
      }}
      onExit={onExit}
      reducedMotion={reducedMotion}
    />
  );
}
