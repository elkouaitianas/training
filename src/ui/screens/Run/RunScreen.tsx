import { useMemo, type CSSProperties, type MouseEvent } from 'react';
import { BreathCircle, cycleSeconds, Figure, frameView } from '../../../animation';
import type { Exercise } from '../../../domain/model/types';
import type { RunnerSnapshot } from '../../../runner';
import './run.css';

export interface RunScreenProps {
  snapshot: RunnerSnapshot;
  exerciseOf: (id: string) => Exercise;
  onPause: () => void;
  onSkip: () => void;
  /** Tocco fuori dai pulsanti in un esercizio a ripetizioni. */
  onCompleteReps: () => void;
  reducedMotion: boolean;
}

/** Token di colore di ogni fase (countdown = preparazione). */
const PHASE_COLOR = {
  countdown: 'var(--prep)',
  exercise: 'var(--work)',
  transition: 'var(--prep)',
  rest: 'var(--rest)',
} as const;

const secondsLeft = (ms: number): number => Math.ceil(ms / 1000);

const pad = (n: number): string => String(n).padStart(2, '0');

/** 24000 ms -> "0:24" (tempo residuo del riposo). */
function restTime(ms: number): string {
  const s = secondsLeft(ms);
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

/** 272900 ms -> "04:32" (tempo trascorso: solo secondi già compiuti). */
function elapsedTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

/** Fascia del tappetino: larghezza piena = frazione di tempo trascorso (REQ-RUN-18). */
function Band({ progress, style }: { progress: number; style?: CSSProperties }) {
  return (
    <div className="run-band" style={style} data-testid="band">
      <div
        className="run-band-fill"
        style={{ width: `${progress * 100}%` }}
        data-testid="band-fill"
      />
    </div>
  );
}

interface StageProps {
  exercise: Exercise;
  elapsedMs: number;
  progress: number;
  reducedMotion: boolean;
}

function FigureStage({ exercise, elapsedMs, progress, reducedMotion }: StageProps) {
  const clip = exercise.animation;
  const view = useMemo(() => frameView(clip), [clip]);
  // La fascia sta sulla linea del suolo: il CSS la allinea all'inquadratura della figura.
  const bandStyle = {
    '--view-width': view.width,
    '--view-height': view.height,
    '--ground': -1 - (view.y + view.height / 2),
  } as CSSProperties;

  return (
    <div className="run-stage">
      <div className="run-figure">
        {/* La figura sta sopra la fascia, come nel prototipo (REQ-RUN-16). */}
        <Band progress={progress} style={bandStyle} />
        <Figure
          clip={clip}
          phase={elapsedMs / 1000 / cycleSeconds(exercise.secondsPerRep, clip)}
          reducedMotion={reducedMotion}
          title={exercise.name}
        />
      </div>
    </div>
  );
}

/** Schermata di esercizio, transizione, riposo e 3-2-1. Solo presentazione. */
export function RunScreen({
  snapshot,
  exerciseOf,
  onPause,
  onSkip,
  onCompleteReps,
  reducedMotion,
}: RunScreenProps) {
  const { segment, remainingMs, segmentProgress, workoutElapsedMs, currentRound } = snapshot;
  if (!segment) return null;

  const { kind, target } = segment;
  const style = { '--phase': PHASE_COLOR[kind] } as CSSProperties;

  if (kind === 'countdown') {
    return (
      <main className="run run-countdown" style={style}>
        <div className="run-count">{secondsLeft(remainingMs)}</div>
      </main>
    );
  }

  // `compile` assegna sempre esercizio e target a ogni segmento.
  const exercise = exerciseOf(segment.exerciseId!);
  const reps = target && 'reps' in target ? target.reps : null;
  const elapsedMs = segment.durationMs - remainingMs;
  const isRest = kind === 'rest';

  function handleTap(event: MouseEvent<HTMLElement>) {
    if (kind !== 'exercise' || reps === null) return;
    if ((event.target as Element).closest('button')) return;
    onCompleteReps();
  }

  let count: number | string = secondsLeft(remainingMs);
  if (isRest) count = restTime(remainingMs);
  else if (kind === 'exercise' && reps !== null) count = reps;

  return (
    <main className="run" style={style} onClick={handleTap}>
      <div className="run-meta">
        <span>
          Giro {currentRound} di {segment.roundsTotal}
        </span>
        <span>{elapsedTime(workoutElapsedMs)}</span>
      </div>
      <div className={String(count).length > 2 ? 'run-count run-count-wide' : 'run-count'}>
        {count}
      </div>
      <div className="run-namebox">
        <div className="run-name">{isRest ? 'Riposo' : exercise.name}</div>
        {kind === 'transition' && <div className="run-sub">Preparati</div>}
        {isRest && <div className="run-sub">Dopo: {exercise.name}</div>}
      </div>
      {isRest ? (
        <div className="run-stage">
          <div className="run-breath">
            <BreathCircle elapsedMs={elapsedMs} reducedMotion={reducedMotion} />
          </div>
          <Band progress={segmentProgress} />
        </div>
      ) : (
        <FigureStage
          exercise={exercise}
          elapsedMs={elapsedMs}
          progress={segmentProgress}
          reducedMotion={reducedMotion}
        />
      )}
      <div className="run-controls">
        <button type="button" className="run-button" aria-label="Pausa" onClick={onPause}>
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <rect x="5.5" y="4" width="4.5" height="16" rx="1.2" />
            <rect x="14" y="4" width="4.5" height="16" rx="1.2" />
          </svg>
        </button>
        <button
          type="button"
          className="run-button"
          aria-label={isRest ? 'Salta riposo' : 'Salta esercizio'}
          onClick={onSkip}
        >
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M4.5 5.2v13.6a.8.8 0 0 0 1.25.66L15 13v5.8h3V5.2h-3V11L5.75 4.54a.8.8 0 0 0-1.25.66z" />
          </svg>
        </button>
      </div>
    </main>
  );
}
