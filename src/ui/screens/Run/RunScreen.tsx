import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { BodyFigure } from '../../../animation/BodyFigure';
import { breathAt } from '../../../animation/breath';
import { cycleSeconds } from '../../../animation/pose';
import type { Tip } from '../../../content';
import type { Segment } from '../../../domain/compiler';
import { coachPhase } from '../../../domain/engine';
import type { Exercise } from '../../../domain/model/types';
import type { RunnerSnapshot } from '../../../runner';
import { Level } from '../../components/Level';
import { formatDuration, pad } from '../Workout/summary';
import { levelValue } from './level';
import { TipCard } from './Tip';
import './run.css';

/** Ciò che il Coach aggiunge alla schermata (T-935). */
export interface RunCoach {
  /** Sottotitolo dell'esercizio; `null`: quello di sempre. */
  hint: string | null;
  edge: 'left' | 'right' | null;
  /** Tempo di lavoro da cui riparte la figura; `null`: segue il segmento. */
  guideFromMs: number | null;
  /** Il posto della sagoma; `null`: niente sagoma. */
  slot: ((element: HTMLElement | null) => void) | null;
  /** Lo specchio grande al posto della schermata; `null`: la schermata di sempre. */
  mirror:
    | ((parts: {
        name: string;
        count: ReactNode;
        meta: ReactNode;
        controls: ReactNode;
        guideMs: number;
      }) => ReactNode)
    | null;
}

export interface RunScreenProps {
  coach?: RunCoach | undefined;
  snapshot: RunnerSnapshot;
  exerciseOf: (id: string) => Exercise;
  onPause: () => void;
  onSkip: () => void;
  /** Tocco fuori dai pulsanti in un esercizio a ripetizioni. */
  onCompleteReps: () => void;
  reducedMotion: boolean;
  /** Il consiglio del conto iniziale (REQ-TIP-01); senza: nessuna cartolina. */
  tip?: Tip | null;
  tipClosedAt?: number | null;
  onCloseTip?: () => void;
}

const SKIP_LABEL = {
  countdown: 'Salta preparazione',
  exercise: 'Salta esercizio',
  transition: 'Salta esercizio',
  rest: 'Salta riposo',
} as const;

/** Il secondo tocco di un doppio tocco su "Inizia" cade su Pausa o Salta: non vale. */
const START_GUARD_MS = 500;

const secondsLeft = (ms: number): number => Math.ceil(ms / 1000);

/** Residuo del riposo: secondi sotto il minuto, poi `m:ss` (24000 -> "24", 90000 -> "1:30"). */
function restTime(ms: number): string {
  const s = secondsLeft(ms);
  return s < 60 ? String(s) : `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

/**
 * Ripetizioni che restano, compresa quella in corso: da `reps` a 1 (D-079). Il residuo va al
 * millisecondo: al confine la virgola mobile non tiene la ripetizione appena finita.
 */
function repsLeft(remainingMs: number, durationMs: number, reps: number): number {
  return Math.max(1, Math.ceil(Math.round(remainingMs) / (durationMs / reps)));
}

/** "12 volte" oppure "40 secondi". */
function goal(target: NonNullable<Segment['target']>): string {
  if ('seconds' in target) return `${target.seconds} secondi`;
  return `${target.reps} ${target.reps === 1 ? 'volta' : 'volte'}`;
}

/** Il tasto tenuto premuto ripete il clic: vale solo la prima pressione. */
function ignoreRepeat(event: KeyboardEvent) {
  if (event.repeat) event.preventDefault();
}

/**
 * Quando il comando di fine serie sparisce, il fuoco passa alla schermata e non a `BODY`.
 * Funzione fissa: React la richiama solo quando il pulsante nasce o muore.
 */
function keepFocus(button: HTMLButtonElement) {
  const screen = button.closest('main')!;
  return () => {
    if (document.activeElement === button) screen.focus({ preventScroll: true });
  };
}

/** Cerchio del respiro guidato nel riposo (REQ-RUN-07). Lo stato viene solo dal tempo. */
function Orb({ elapsedMs, reducedMotion }: { elapsedMs: number; reducedMotion: boolean }) {
  const { word, scale } = breathAt(elapsedMs);
  return (
    <div
      className="run-orb"
      style={{ transform: `scale(${reducedMotion ? 1 : 0.68 + 0.32 * scale})` }}
    >
      <span>{word}</span>
    </div>
  );
}

/**
 * Schermata di conto iniziale, esercizio, transizione e riposo su "Il livello" (D-068).
 * Solo presentazione: `Level` la disegna due volte, quindi qui dentro non c'è stato.
 */
export function RunScreen({
  snapshot,
  exerciseOf,
  onPause,
  onSkip,
  onCompleteReps,
  reducedMotion,
  tip = null,
  tipClosedAt = null,
  onCloseTip = () => undefined,
  coach,
}: RunScreenProps) {
  const sagoma = coach?.slot ?? null;
  const { segment, remainingMs, workoutElapsedMs, currentRound } = snapshot;
  if (!segment) return null;

  // `compile` assegna sempre esercizio e target a ogni segmento.
  const { kind } = segment;
  const target = segment.target!;
  const exercise = exerciseOf(segment.exerciseId!);
  const reps = 'reps' in target ? target.reps : null;
  const elapsedMs = segment.durationMs - remainingMs;
  const clip = exercise.animation;

  // Coach in attesa della posizione: la serie non si chiude a mano, c'è "Salta" (D-098).
  const waiting = coachPhase(snapshot.state) === 'waiting';

  const guarded = kind === 'countdown' && elapsedMs < START_GUARD_MS;
  const unlessGuarded = (action: () => void) => () => {
    if (!guarded) action();
  };

  function handleTap(event: MouseEvent<HTMLElement>) {
    if (kind !== 'exercise' || reps === null || waiting) return;
    if ((event.target as Element).closest('button')) return;
    onCompleteReps();
  }

  let count: number | string = secondsLeft(remainingMs);
  if (kind === 'rest') count = restTime(remainingMs);
  else if (kind === 'exercise' && reps !== null) {
    count = repsLeft(remainingMs, segment.durationMs, reps);
  }

  let name = exercise.name;
  if (kind === 'countdown') name = 'Preparati';
  if (kind === 'rest') name = 'Riposo';

  let sub: string | null = null;
  if (kind === 'transition') sub = `Preparati: ${goal(target)}`;
  else if (kind !== 'exercise') sub = `Dopo: ${exercise.name}, ${goal(target)}`;
  if (kind === 'exercise' && coach?.hint != null) sub = coach.hint;
  const from = kind === 'exercise' ? (coach?.guideFromMs ?? null) : null;
  const guideMs = from === null ? elapsedMs : workoutElapsedMs - from;

  // In una serie vale il totale: il corpo non cambia mentre il numero scende (100 -> 99).
  const { length } = String(kind === 'exercise' && reps !== null ? reps : count);
  let countClass = 'run-count';
  if (length > 2) countClass += ' run-count-wide';
  // "10:00": oggi il riposo arriva a 9:57, ma un numero così non va tagliato.
  if (length > 4) countClass += ' run-count-longest';

  const meta = (
    <div className="run-meta">
      <span>
        Giro {currentRound} di {segment.roundsTotal}
      </span>
      <span>{formatDuration(workoutElapsedMs)}</span>
    </div>
  );
  const number =
    kind === 'exercise' && reps !== null && !waiting ? (
      // Serie a ripetizioni: il numero è il comando per la tastiera. `key`: una serie
      // nuova è un pulsante nuovo, così un tasto premuto non chiude anche quella.
      <button
        key={snapshot.state.index}
        ref={keepFocus}
        type="button"
        className={countClass}
        aria-label={`${reps} ${reps === 1 ? 'ripetizione' : 'ripetizioni'}, completa la serie`}
        onKeyDown={ignoreRepeat}
        onClick={onCompleteReps}
      >
        {count}
      </button>
    ) : (
      <div className={countClass}>{count}</div>
    );
  const controls = (
    <div className="run-controls">
      <button
        type="button"
        className="run-button"
        aria-label="Pausa"
        onClick={unlessGuarded(onPause)}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <rect x="5.5" y="4" width="4.5" height="16" rx="1.2" />
          <rect x="14" y="4" width="4.5" height="16" rx="1.2" />
        </svg>
      </button>
      <button
        type="button"
        className="run-button"
        aria-label={SKIP_LABEL[kind]}
        onClick={unlessGuarded(onSkip)}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M5 5v14l10-6v6h3V5h-3v6z" />
        </svg>
      </button>
    </div>
  );

  return (
    // `tabIndex={-1}`: riceve il fuoco solo da `keepFocus`, non entra nell'ordine del Tab.
    <main
      className={`run run-${kind}${sagoma ? ' run-coach-set' : ''}`}
      tabIndex={-1}
      onClick={handleTap}
    >
      {coach?.mirror ? (
        coach.mirror({ name: exercise.name, count: number, meta, controls, guideMs })
      ) : (
        <Level value={levelValue(snapshot)} tone={kind === 'exercise' ? 'work' : 'rest'}>
          <div className="run-screen">
            {meta}
            {number}
            <div className="run-namebox">
              <div className={name.length > 14 ? 'run-name run-name-long' : 'run-name'}>{name}</div>
              {sub !== null && <div className="run-sub">{sub}</div>}
            </div>
            <div className="run-stage">
              {kind === 'rest' ? (
                <div className="run-breath">
                  <Orb elapsedMs={elapsedMs} reducedMotion={reducedMotion} />
                </div>
              ) : (
                <div className="run-figure">
                  <BodyFigure
                    clip={clip}
                    phase={guideMs / 1000 / cycleSeconds(exercise.secondsPerRep, clip)}
                    reducedMotion={reducedMotion}
                    title={exercise.name}
                  />
                </div>
              )}
            </div>
            {controls}
          </div>
        </Level>
      )}
      {/* La sagoma è disegnata fuori da `Level`, che disegna tutto due volte. */}
      {sagoma && <div className="coach-mini" ref={sagoma} aria-hidden="true" />}
      {coach?.edge && <div className={`coach-edge coach-edge-${coach.edge}`} data-testid="edge" />}
      {/* Una sola, fuori da `Level`, che disegna tutto due volte. */}
      {tip && (
        <TipCard
          tip={tip}
          snapshot={snapshot}
          closedAt={tipClosedAt}
          onClose={onCloseTip}
          buttonRef={keepFocus}
        />
      )}
    </main>
  );
}
