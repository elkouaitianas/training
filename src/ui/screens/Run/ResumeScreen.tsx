import { useEffect, useRef } from 'react';
import { BodyFigure } from '../../../animation/BodyFigure';
import { cycleSeconds } from '../../../animation/pose';
import type { Exercise } from '../../../domain/model/types';
import type { RunnerSnapshot } from '../../../runner';
import { Level } from '../../components/Level';
import { formatDuration } from '../Workout/summary';
import './run.css';

/** Durata del conto dopo "Riprendi" (D-101). */
export const RESUME_MS = 3000;

export interface ResumeScreenProps {
  /** Lo stato in pausa: durante il conto non cambia. */
  snapshot: RunnerSnapshot;
  exerciseOf: (id: string) => Exercise;
  /** Tempo passato del conto, da 0 a `RESUME_MS`. */
  elapsedMs: number;
  onPause: () => void;
  reducedMotion: boolean;
}

/**
 * Il conto 3, 2, 1 prima che l'esercizio riprenda (REQ-RUN-09, D-101): l'aspetto del conto
 * iniziale. La figura è ferma nel punto da cui riparte.
 */
export function ResumeScreen({
  snapshot,
  exerciseOf,
  elapsedMs,
  onPause,
  reducedMotion,
}: ResumeScreenProps) {
  const { segment, remainingMs, workoutElapsedMs, currentRound } = snapshot;
  const exercise = exerciseOf(segment!.exerciseId!);
  const { name } = exercise;
  const main = useRef<HTMLElement>(null);
  const status = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    // "Riprendi" è sparito: il fuoco non resta su `BODY`.
    main.current!.focus({ preventScroll: true });
    // Scritto dopo, in una regione già presente: il lettore di schermo lo dice una volta.
    status.current!.textContent = `Si riprende tra 3 secondi: ${name}`;
  }, [name]);

  return (
    <main className="run run-resume" tabIndex={-1} ref={main}>
      <p className="sr-only" role="status" ref={status} />
      <Level value={elapsedMs / RESUME_MS} tone="rest">
        <div className="run-screen">
          <div className="run-meta">
            <span>
              Giro {currentRound} di {segment!.roundsTotal}
            </span>
            <span>{formatDuration(workoutElapsedMs)}</span>
          </div>
          <div className="run-count">{Math.ceil((RESUME_MS - elapsedMs) / 1000)}</div>
          <div className="run-namebox">
            <div className={name.length > 14 ? 'run-name run-name-long' : 'run-name'}>{name}</div>
          </div>
          <div className="run-stage">
            <div className="run-figure">
              <BodyFigure
                clip={exercise.animation}
                phase={
                  (segment!.durationMs - remainingMs) /
                  1000 /
                  cycleSeconds(exercise.secondsPerRep, exercise.animation)
                }
                reducedMotion={reducedMotion}
                title={name}
              />
            </div>
          </div>
          <div className="run-controls">
            <button type="button" className="run-button" aria-label="Pausa" onClick={onPause}>
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <rect x="5.5" y="4" width="4.5" height="16" rx="1.2" />
                <rect x="14" y="4" width="4.5" height="16" rx="1.2" />
              </svg>
            </button>
          </div>
        </div>
      </Level>
    </main>
  );
}
