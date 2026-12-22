import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BodyFigure, cycleSeconds } from '../../../animation';
import { plannedDurationMs } from '../../../domain/compiler';
import type { Exercise, Workout } from '../../../domain/model/types';
import { TopBar } from '../../components';
import { catalogOf, timelineOf } from '../Workout/session';
import { pad } from '../Workout/summary';
import { paramValue, stepParam, targetOf, type BlockField, type Param } from './params';
import '../../theme/level.css';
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

/** Posa delle figure ferme: a circa metà del movimento, come nel prototipo. */
const STILL_PHASE = 0.48;

const ROUND_PARAMS: [BlockField, string][] = [
  ['rounds', 'Giri'],
  ['restBetweenRoundsSec', 'Riposo tra giri, secondi'],
  ['restBetweenStepsSec', 'Riposo tra esercizi, secondi'],
];

/** 605000 ms -> "10:05". */
function clock(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

/** Anteprima in movimento con la zona che lavora (REQ-PRE-02). Ferma con il movimento ridotto. */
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
      <BodyFigure
        clip={clip}
        phase={elapsedMs / 1000 / cycleSeconds(exercise.secondsPerRep, clip)}
        reducedMotion={reducedMotion}
        title={exercise.name}
      />
    </div>
  );
}

/** "Muscoli: petto, tricipiti. Con tappetino." I muscoli vengono dagli esercizi, senza doppioni. */
function factsOf(workout: Workout, exerciseOf: PreStartScreenProps['exerciseOf']): string {
  const names = workout.blocks.flatMap(({ steps }) =>
    steps.flatMap((step) => exerciseOf(step.exerciseId).muscles),
  );
  const muscles = [...new Set(names.map((name) => name.toLowerCase()))].join(', ');
  const equipment = workout.equipment === 'nessuna' ? 'Senza attrezzatura' : 'Con tappetino';
  return `Muscoli: ${muscles}. ${equipment}.`;
}

/** Schermata "Prima della partenza", stile "Il livello" (D-068). Solo presentazione. */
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
  const page = useRef<HTMLElement>(null);
  const catalog = catalogOf(workout, exerciseOf);
  const timeline = timelineOf(workout, exerciseOf);
  const exercises = workout.blocks.reduce((n, block) => n + block.steps.length, 0);
  const rounds = workout.blocks.map((block) => block.rounds).join(' + ');
  const many = workout.blocks.length > 1;

  // La riga aperta prima, chiudendosi, sposta le altre: il nome di quella nuova resta in vista.
  useLayoutEffect(() => {
    // `?.` sul metodo: jsdom non lo ha.
    page.current!.querySelector('[aria-expanded="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [openStep]);

  function stepper(label: string, param: Param) {
    const less = stepParam(workout, catalog, param, -1);
    const more = stepParam(workout, catalog, param, 1);
    return (
      <div className="pre-stepper" role="group" aria-label={label} key={label}>
        <span>{label}</span>
        <button
          type="button"
          aria-label={`${label}: meno`}
          // `aria-disabled` e non `disabled`: il fuoco della tastiera resta qui.
          aria-disabled={less === workout}
          onClick={() => less !== workout && onChange(less)}
        >
          −
        </button>
        <output>{paramValue(workout, param)}</output>
        <button
          type="button"
          aria-label={`${label}: più`}
          aria-disabled={more === workout}
          onClick={() => more !== workout && onChange(more)}
        >
          +
        </button>
      </div>
    );
  }

  return (
    <main className="prestart l-empty" ref={page}>
      <TopBar title={workout.name} onBack={onExit} />
      <div className="pre-split">
        <div className="pre-col">
          <p className="pre-sum">
            <b data-testid="duration" aria-live="polite" aria-atomic="true">
              {clock(plannedDurationMs(timeline))}
            </b>
            <span>
              {rounds} {rounds === '1' ? 'giro' : 'giri'} da {exercises}{' '}
              {exercises === 1 ? 'esercizio' : 'esercizi'}
            </span>
          </p>
          <p className="pre-about">{workout.description}</p>
          {workout.blocks.map((_, block) => (
            <div
              key={block}
              role={many ? 'group' : undefined}
              aria-label={many ? `Blocco ${block + 1}` : undefined}
            >
              {many && <h2 className="pre-block">Blocco {block + 1}</h2>}
              {ROUND_PARAMS.map(([field, label]) => stepper(label, { block, field }))}
            </div>
          ))}
        </div>
        <div className="pre-col">
          <ul className="pre-list">
            {workout.blocks.map(({ steps }, block) =>
              steps.map((step, index) => {
                const key = `${block}-${index}`;
                const exercise = exerciseOf(step.exerciseId);
                const reps = step.kind === 'reps';
                const unit = reps ? (step.reps === 1 ? 'volta' : 'volte') : 's';
                const open = openStep === key;
                return (
                  <li key={key}>
                    <h2>
                      <button
                        type="button"
                        className="pre-head"
                        aria-expanded={open}
                        onClick={() => setOpenStep(open ? null : key)}
                      >
                        <span className="pre-thumb">
                          <BodyFigure clip={exercise.animation} phase={STILL_PHASE} hot={false} />
                        </span>
                        <span className="pre-text">
                          <b>{exercise.name}</b>{' '}
                          <span>
                            {targetOf(step)} {unit}, {exercise.level}
                          </span>
                        </span>
                      </button>
                    </h2>
                    {open && (
                      <div className="pre-body">
                        <Preview exercise={exercise} reducedMotion={reducedMotion} />
                        {stepper(reps ? 'Volte' : 'Secondi', { block, step: index })}
                        <h3>Come si fa</h3>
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
                      </div>
                    )}
                  </li>
                );
              }),
            )}
          </ul>
          <p className="pre-facts">{factsOf(workout, exerciseOf)}</p>
        </div>
      </div>
      <div className="pre-dock">
        <button type="button" className="pre-start" onClick={onStart}>
          Inizia
        </button>
      </div>
    </main>
  );
}
