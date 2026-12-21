import { useEffect, useState, type ReactNode } from 'react';
import { cycleSeconds, Figure } from '../../../animation';
import { plannedDurationMs, type Segment } from '../../../domain/compiler';
import type { Exercise, Workout } from '../../../domain/model/types';
import { catalogOf, timelineOf } from '../Workout/session';
import { pad } from '../Workout/summary';
import { paramValue, stepParam, targetOf, type BlockField, type Param } from './params';
import './prestart.css';

export interface PreStartScreenProps {
  /** Già validato. Contiene le modifiche fatte finora. */
  workout: Workout;
  exerciseOf: (id: string) => Exercise;
  /** Riceve la copia modificata (REQ-PRE-03). */
  onChange: (workout: Workout) => void;
  onStart: () => void;
  onExit: () => void;
  reducedMotion: boolean;
}

/** Posa delle miniature: a un terzo del ciclo il movimento si riconosce. */
const THUMB_PHASE = 0.35;

const ROUND_PARAMS: [BlockField, string][] = [
  ['rounds', 'Giri'],
  ['restBetweenRoundsSec', 'Riposo tra giri (s)'],
  ['restBetweenStepsSec', 'Riposo tra esercizi (s)'],
];

/** 605000 ms -> "10:05". */
function clock(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

/** L'allenamento in una striscia: alto = lavoro, basso = cambio e riposo. */
function Strip({ timeline }: { timeline: Segment[] }) {
  const ends = timeline.reduce<number[]>(
    (all, segment) => [...all, (all.at(-1) ?? 0) + segment.durationMs],
    [],
  );
  return (
    <svg
      className="pre-strip"
      viewBox={`0 0 ${ends.at(-1)} 12`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {timeline.map((segment, i) => {
        const work = segment.kind === 'exercise';
        return (
          <rect
            key={i}
            className={`pre-strip-${segment.kind}`}
            x={ends[i]! - segment.durationMs}
            width={segment.durationMs}
            y={work ? 0 : 7}
            height={work ? 12 : 5}
          />
        );
      })}
    </svg>
  );
}

/** Anteprima in movimento (REQ-PRE-02). Ferma con il movimento ridotto. */
function Preview({ exercise, reducedMotion }: { exercise: Exercise; reducedMotion: boolean }) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (reducedMotion) return;
    let start: number | null = null;
    let frame = requestAnimationFrame(function loop(now) {
      start ??= now;
      setElapsedMs(now - start);
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion]);

  const clip = exercise.animation;
  return (
    <div className="pre-preview">
      <Figure
        clip={clip}
        phase={elapsedMs / 1000 / cycleSeconds(exercise.secondsPerRep, clip)}
        reducedMotion={reducedMotion}
        title={exercise.name}
      />
    </div>
  );
}

interface RowProps {
  open: boolean;
  onToggle: () => void;
  head: ReactNode;
  children: ReactNode;
}

/** Riga che si apre. */
function Row({ open, onToggle, head, children }: RowProps) {
  return (
    <div className="pre-row">
      <h2>
        <button type="button" className="pre-head" aria-expanded={open} onClick={onToggle}>
          {head}
          <svg
            className="pre-chevron"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            aria-hidden="true"
          >
            <path d="M5 9l7 7 7-7" />
          </svg>
        </button>
      </h2>
      {open && <div className="pre-body">{children}</div>}
    </div>
  );
}

/** Schermata "Prima della partenza", variante A (D-062). Solo presentazione. */
export function PreStartScreen({
  workout,
  exerciseOf,
  onChange,
  onStart,
  onExit,
  reducedMotion,
}: PreStartScreenProps) {
  /** Una sola riga di esercizio aperta per volta. */
  const [openStep, setOpenStep] = useState<string | null>(null);
  const [openRounds, setOpenRounds] = useState(false);
  const catalog = catalogOf(workout, exerciseOf);
  const timeline = timelineOf(workout, exerciseOf);
  const exercises = workout.blocks.reduce((n, block) => n + block.steps.length, 0);
  const rounds = workout.blocks.map((block) => block.rounds).join(' + ');
  const many = workout.blocks.length > 1;

  function stepper(label: string, param: Param) {
    const less = stepParam(workout, catalog, param, -1);
    const more = stepParam(workout, catalog, param, 1);
    return (
      <div className="pre-stepper" role="group" aria-label={label} key={label}>
        <span>{label}</span>
        <button
          type="button"
          aria-label={`${label}: meno`}
          disabled={less === workout}
          onClick={() => onChange(less)}
        >
          −
        </button>
        <output>{paramValue(workout, param)}</output>
        <button
          type="button"
          aria-label={`${label}: più`}
          disabled={more === workout}
          onClick={() => onChange(more)}
        >
          +
        </button>
      </div>
    );
  }

  return (
    <main className="prestart">
      <div className="pre-scroll">
        <div className="pre-bar">
          <button type="button" className="pre-back" aria-label="Indietro" onClick={onExit}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <h1>{workout.name}</h1>
        </div>
        <div className="pre-split">
          <div className="pre-col">
            <p className="pre-sum">
              <b data-testid="duration">{clock(plannedDurationMs(timeline))}</b>
              <span>
                {rounds} {rounds === '1' ? 'giro' : 'giri'} da {exercises}{' '}
                {exercises === 1 ? 'esercizio' : 'esercizi'}
              </span>
            </p>
            <Strip timeline={timeline} />
            <div className="pre-legend">
              <span className="pre-legend-work">lavoro</span>
              <span className="pre-legend-change">cambio</span>
              <span className="pre-legend-rest">riposo</span>
            </div>
            <Row
              open={openRounds}
              onToggle={() => setOpenRounds(!openRounds)}
              head={<span className="pre-name pre-wide">Giri e riposi</span>}
            >
              {workout.blocks.map((_, block) => (
                <div
                  className="pre-group"
                  key={block}
                  role={many ? 'group' : undefined}
                  aria-label={many ? `Blocco ${block + 1}` : undefined}
                >
                  {many && <h3>Blocco {block + 1}</h3>}
                  {ROUND_PARAMS.map(([field, label]) => stepper(label, { block, field }))}
                </div>
              ))}
            </Row>
          </div>
          <div className="pre-col">
            <div>
              {workout.blocks.map(({ steps }, block) =>
                steps.map((step, index) => {
                  const key = `${block}-${index}`;
                  const exercise = exerciseOf(step.exerciseId);
                  const reps = step.kind === 'reps';
                  const unit = reps ? (step.reps === 1 ? 'volta' : 'volte') : 's';
                  return (
                    <Row
                      key={key}
                      open={openStep === key}
                      onToggle={() => setOpenStep(openStep === key ? null : key)}
                      head={
                        <>
                          <span className="pre-thumb" aria-hidden="true">
                            <Figure
                              clip={exercise.animation}
                              phase={THUMB_PHASE}
                              reducedMotion={reducedMotion}
                              title={exercise.name}
                            />
                          </span>
                          <span className="pre-name">{exercise.name}</span>
                          <b>
                            {targetOf(step)} {unit}
                          </b>
                        </>
                      }
                    >
                      <Preview exercise={exercise} reducedMotion={reducedMotion} />
                      {stepper(reps ? 'Ripetizioni' : 'Secondi', { block, step: index })}
                      <ol>
                        {exercise.instructions.map((text) => (
                          <li key={text}>{text}</li>
                        ))}
                      </ol>
                      <h3>Errori comuni</h3>
                      <ul>
                        {exercise.commonErrors.map((text) => (
                          <li key={text}>{text}</li>
                        ))}
                      </ul>
                    </Row>
                  );
                }),
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="pre-dock">
        <button type="button" className="pre-start" onClick={onStart}>
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7 4.5v15l12-7.5z" />
          </svg>
          Inizia
        </button>
      </div>
    </main>
  );
}
