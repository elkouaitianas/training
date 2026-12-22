import { useState } from 'react';
import type { Exercise } from '../../../domain/model/types';
import type { RunnerSnapshot } from '../../../runner';
import { formatDuration } from '../Workout/summary';
import '../../theme/level.css';
import './pause.css';

export interface PauseScreenProps {
  snapshot: RunnerSnapshot;
  exerciseOf: (id: string) => Exercise;
  onResume: () => void;
  onRestart: () => void;
  onSkip: () => void;
  /** Chiamata solo dopo la conferma. */
  onEnd: () => void;
}

/** Schermata di pausa e conferma di "Termina" (REQ-RUN-09, D-030). Solo presentazione. */
export function PauseScreen({
  snapshot,
  exerciseOf,
  onResume,
  onRestart,
  onSkip,
  onEnd,
}: PauseScreenProps) {
  const [confirm, setConfirm] = useState<'no' | 'asking' | 'cancelled'>('no');
  const { segment, currentRound, workoutElapsedMs } = snapshot;
  if (!segment) return null;

  // `compile` assegna sempre l'esercizio: corrente (exercise) o successivo (altre fasi).
  const { name } = exerciseOf(segment.exerciseId!);

  return (
    <main className="pause l-full">
      <h1 className="pause-title">In pausa</h1>
      <p className="pause-meta">
        {segment.kind === 'exercise' ? name : `Prossimo: ${name}`}, giro {currentRound} di{' '}
        {segment.roundsTotal}
        <br />
        Tempo trascorso {formatDuration(workoutElapsedMs)}
      </p>
      {confirm === 'asking' ? (
        <div className="pause-confirm l-empty" role="alertdialog" aria-labelledby="pause-question">
          <h2 id="pause-question">Terminare l’allenamento?</h2>
          <button type="button" className="pause-button pause-primary" onClick={onEnd}>
            Sì, termina
          </button>
          <button
            type="button"
            className="pause-button"
            autoFocus
            onClick={() => setConfirm('cancelled')}
          >
            Annulla
          </button>
        </div>
      ) : (
        <>
          <button type="button" className="pause-button pause-primary" onClick={onResume}>
            Riprendi
          </button>
          <button type="button" className="pause-button" onClick={onRestart}>
            Ricomincia esercizio
          </button>
          <button type="button" className="pause-button" onClick={onSkip}>
            Salta esercizio
          </button>
          <button
            type="button"
            className="pause-button"
            // Dopo "Annulla" il fuoco torna qui (T-917).
            autoFocus={confirm === 'cancelled'}
            onClick={() => setConfirm('asking')}
          >
            Termina allenamento
          </button>
        </>
      )}
    </main>
  );
}
