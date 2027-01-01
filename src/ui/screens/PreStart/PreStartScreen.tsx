import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { BodyFigure, cycleSeconds } from '../../../animation';
import { plannedDurationMs } from '../../../domain/compiler';
import { choose, easier, harder } from '../../../domain/levels';
import type { Exercise, Workout } from '../../../domain/model/types';
import { LevelButton, LevelOptions, Sheet, TopBar, useSheet } from '../../components';
import { catalogOf, timelineOf } from '../Workout/session';
import { formatDuration } from '../Workout/summary';
import {
  paramValue,
  stepParam,
  targetOf,
  timingSummary,
  type BlockField,
  type Param,
} from './params';
import type { Personal } from './PreStartFlow';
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
  /** Livello e varianti (REQ-LEV-01, REQ-LEV-02). Senza: non compaiono. */
  personal?: Personal | undefined;
  /** Avviso breve, letto anche dal lettore di schermo (D-076). */
  notice?: string | undefined;
  /** L'interruttore del Coach (T-935). Senza: non compare. */
  coach?: { control: ReactNode; on: boolean; preparing: boolean } | undefined;
}

/** Posa delle figure ferme: a circa metà del movimento, come nel prototipo. */
const STILL_PHASE = 0.48;

const ROUND_PARAMS: [BlockField, string][] = [
  ['rounds', 'Giri'],
  ['restBetweenRoundsSec', 'Riposo tra giri, secondi'],
  ['restBetweenStepsSec', 'Riposo tra esercizi, secondi'],
];

const DIRECTIONS = [
  ['easier', 'Più facile', easier],
  ['harder', 'Più difficile', harder],
] as const;

type Direction = (typeof DIRECTIONS)[number][0];

/** "Più facile" e "Più difficile" per un passo. Il pulsante manca se la variante non c'è. */
function Variants({
  exerciseId,
  blockIds,
  personal,
  onChoose,
}: {
  exerciseId: string;
  /** Gli esercizi del blocco: una variante già presente non si può scegliere. */
  blockIds: readonly string[];
  personal: Personal;
  onChoose: (row: HTMLElement, direction: Direction, chosen: string[]) => void;
}) {
  const id = useId();
  const { catalog, chosen } = personal;
  const found = DIRECTIONS.flatMap(([direction, label, find]) => {
    const variant = find(exerciseId, catalog);
    return variant === undefined ? [] : [{ direction, label, variant }];
  });
  if (found.length === 0) return null;
  return (
    <div className="pre-variants">
      {found.map(({ direction, label, variant }) => {
        const taken = blockIds.includes(variant);
        const { name } = catalog[variant]!;
        return (
          <div key={direction}>
            <button
              type="button"
              data-dir={direction}
              aria-disabled={taken}
              aria-describedby={taken ? `${id}-${direction}` : undefined}
              onClick={(event) =>
                !taken &&
                onChoose(
                  event.currentTarget.closest('li')!,
                  direction,
                  choose(chosen, variant, catalog),
                )
              }
            >
              <b>{label}</b> <span>{name}</span>
            </button>
            {taken && <p id={`${id}-${direction}`}>{name} è già in questo blocco.</p>}
          </div>
        );
      })}
    </div>
  );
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
  personal,
  notice,
  coach,
}: PreStartScreenProps) {
  /** Una sola riga di esercizio aperta per volta. */
  const [openStep, setOpenStep] = useState<string | null>(null);
  const page = useRef<HTMLElement>(null);
  /** Le righe di giri e riposi: chiuse all'inizio (REQ-PRE-03). */
  const [timingOpen, setTimingOpen] = useState(false);
  const timingId = useId();
  const catalog = catalogOf(workout, exerciseOf);
  const timeline = timelineOf(workout, exerciseOf);
  const chosenLevel = personal?.level ?? workout.level;
  const many = workout.blocks.length > 1;
  const sheet = useSheet(
    personal?.sheetOpen ?? false,
    () => personal?.onOpenSheet(),
    () => personal?.onCloseSheet(),
    () => page.current!.querySelector<HTMLElement>('.level-button')!,
  );
  /** La variante appena scelta: il suo pulsante può sparire. */
  const picked = useRef<{ row: HTMLElement; direction: Direction } | null>(null);
  useLayoutEffect(() => {
    if (!picked.current) return;
    const { row, direction } = picked.current;
    picked.current = null;
    // Se il pulsante premuto non c'è più, il fuoco va sull'altro.
    (
      row.querySelector<HTMLElement>(`[data-dir="${direction}"]`) ??
      row.querySelector<HTMLElement>('[data-dir]')!
    ).focus();
  }, [personal?.chosen]);

  // La riga aperta prima, chiudendosi, sposta le altre: il nome di quella nuova resta in vista.
  useLayoutEffect(() => {
    // `?.` sul metodo: jsdom non lo ha.
    page
      .current!.querySelector('.pre-head[aria-expanded="true"]')
      ?.scrollIntoView?.({ block: 'nearest' });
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
    <>
      <main
        className="prestart l-empty"
        ref={page}
        // Il secondo tocco di un doppio tocco sul pannello non preme nulla. `detail` 0: tastiera.
        onClickCapture={(event) => {
          if (event.detail !== 0 && sheet.justClosed()) event.stopPropagation();
        }}
      >
        <TopBar title={workout.name} onBack={onExit} />
        <div className="pre-split">
          <div className="pre-col">
            <p className="pre-sum">
              <b data-testid="duration" aria-live="polite" aria-atomic="true">
                {coach?.on && <small>circa </small>}
                {formatDuration(plannedDurationMs(timeline), 1)}
              </b>
            </p>
            <div className="pre-row">
              {personal && <LevelButton level={personal.level} onClick={sheet.show} />}
              <button
                type="button"
                className="pre-rounds"
                aria-expanded={timingOpen}
                aria-controls={timingId}
                onClick={() => setTimingOpen(!timingOpen)}
              >
                {/* Se va a capo, va a capo dopo i giri: il riposo resta intero. */}
                <span>{timingSummary(workout).replace(/(?<=, .*) /g, '\u00a0')}</span>
                <svg className="level-chevron" viewBox="0 0 12 8" aria-hidden="true">
                  <path d="M1 1.5l5 5 5-5" />
                </svg>
              </button>
            </div>
            <div className="pre-timing" id={timingId} hidden={!timingOpen}>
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
            {personal && (
              <p className="pre-notice" role="status">
                {notice}
              </p>
            )}
            {coach?.control}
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
                              {targetOf(step)} {unit}
                              {exercise.level !== chosenLevel && `, ${exercise.level}`}
                            </span>
                            {personal?.chosen.includes(step.exerciseId) && (
                              <>
                                {' '}
                                <em>Scelta personale</em>
                              </>
                            )}
                          </span>
                        </button>
                      </h2>
                      {open && (
                        <div className="pre-body">
                          {personal && (
                            <Variants
                              exerciseId={step.exerciseId}
                              blockIds={steps.map((s) => s.exerciseId)}
                              personal={personal}
                              onChoose={(row, direction, chosen) => {
                                picked.current = { row, direction };
                                personal.onChosen(chosen);
                              }}
                            />
                          )}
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
            <p className="pre-about">{workout.description}</p>
            <p className="pre-facts">{factsOf(workout, exerciseOf)}</p>
          </div>
        </div>
        <div className="pre-dock">
          <button
            type="button"
            className="pre-start"
            // `aria-disabled`: il fuoco resta qui mentre il Coach si prepara.
            aria-disabled={coach?.preparing || undefined}
            onClick={() => !coach?.preparing && onStart()}
          >
            Inizia
          </button>
        </div>
      </main>
      {personal && (
        <Sheet {...sheet.props} title="Livello generale" closable>
          <LevelOptions
            value={personal.level}
            onSelect={(level) => level !== personal.level && personal.onLevel(level)}
          />
        </Sheet>
      )}
    </>
  );
}
