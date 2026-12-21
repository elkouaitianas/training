import { useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import { compile, plannedDurationMs } from '../../../domain/compiler';
import type { Catalog, Category, Level, Workout } from '../../../domain/model';
import { suggest } from '../../../domain/suggest';
import { WorkoutStrip } from '../../components';
import { formatDuration } from '../Workout/summary';
import './home.css';

export type DurationFilter = 'all' | 'short' | 'long';

export interface HomeChoices {
  minutes: number;
  /** Categoria facoltativa di "Ho X minuti". */
  suggestCategory: Category | 'all';
  category: Category | 'all';
  duration: DurationFilter;
}

export const HOME_CHOICES: HomeChoices = {
  minutes: 20,
  suggestCategory: 'all',
  category: 'all',
  duration: 'all',
};

/** Scorrimento della pagina (verticale) e della colonna dell'elenco (orizzontale). */
export interface HomeScroll {
  page: number;
  list: number;
}

export interface HomeScreenProps {
  /** Già validati. */
  workouts: readonly Workout[];
  catalog: Catalog;
  choices: HomeChoices;
  /** Conserva lo scorrimento quando la home si smonta. */
  scrollRef: RefObject<HomeScroll>;
  onChoose: (change: Partial<HomeChoices>) => void;
  onOpen: (workout: Workout) => void;
  onHistory: () => void;
  onSettings: () => void;
}

const CATEGORIES: [Category, string][] = [
  ['full-body', 'Full Body'],
  ['parte-alta', 'Parte alta'],
  ['parte-bassa', 'Parte bassa'],
  ['core', 'Core'],
  ['cardio', 'Cardio'],
  ['mobilita', 'Mobilità'],
];

/** Intervalli in minuti, estremi compresi (REQ-HOME-03, D-018). */
const DURATIONS: Record<DurationFilter, [string, number, number]> = {
  all: ['Ogni durata', 0, Infinity],
  short: ['10–15 min', 10, 15],
  long: ['20–30 min', 20, 30],
};

const MINUTES = [10, 15, 20, 25, 30];
/** La larghezza piena delle schede vale 25 minuti: le strisce si confrontano a colpo d'occhio. */
const STRIP_SCALE_MS = 25 * 60_000;
const LEVELS: Record<Level, string> = {
  principiante: 'principiante',
  intermedio: 'intermedio',
  avanzato: 'avanzato',
};

const stepsOf = (workout: Workout) => workout.blocks.flatMap((block) => block.steps);

/** I gruppi muscolari vengono dagli esercizi, senza doppioni. */
function musclesOf(workout: Workout, catalog: Catalog): string {
  const names = stepsOf(workout).flatMap((step) => catalog[step.exerciseId]!.muscles);
  const text = [...new Set(names.map((name) => name.toLowerCase()))].join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function factsOf(workout: Workout): string {
  const count = stepsOf(workout).length;
  const exercises = count === 1 ? '1 esercizio' : `${count} esercizi`;
  const equipment = workout.equipment === 'nessuna' ? 'attrezzatura: nessuna' : 'con tappetino';
  return `${exercises}, livello ${LEVELS[workout.level]}, ${equipment}`;
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {children}
    </svg>
  );
}

export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="icon-button back" aria-label="Indietro" onClick={onClick}>
      <Icon>
        <path d="M15 5l-7 7 7 7" />
      </Icon>
    </button>
  );
}

function Select<T extends string>(props: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <select
      aria-label={props.label}
      value={props.value}
      onChange={(event) => props.onChange(event.target.value as T)}
    >
      {props.options.map(([value, name]) => (
        <option key={value} value={value}>
          {name}
        </option>
      ))}
    </select>
  );
}

/** Home C (D-062): "Ho X minuti" in alto, poi filtri ed elenco. */
export function HomeScreen({
  workouts,
  catalog,
  choices,
  scrollRef,
  onChoose,
  onOpen,
  onHistory,
  onSettings,
}: HomeScreenProps) {
  const { minutes, suggestCategory, category, duration } = choices;
  const list = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLElement>(null);
  const column = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const main = page.current!;
    const side = column.current;
    main.scrollTop = scrollRef.current.page;
    if (side) side.scrollTop = scrollRef.current.list;
    return () => {
      scrollRef.current = { page: main.scrollTop, list: side?.scrollTop ?? 0 };
    };
  }, [scrollRef]);
  const cards = useMemo(
    () =>
      workouts.map((workout) => {
        const segments = compile(workout, catalog);
        return { workout, segments, ms: plannedDurationMs(segments) };
      }),
    [workouts, catalog],
  );
  const proposal = useMemo(() => {
    const found = suggest(
      minutes,
      workouts,
      catalog,
      suggestCategory === 'all' ? undefined : suggestCategory,
    );
    return found && { ...found, segments: compile(found.workout, catalog) };
  }, [minutes, workouts, catalog, suggestCategory]);

  const [, from, to] = DURATIONS[duration];
  const shown = cards.filter(
    ({ workout, ms }) =>
      (category === 'all' || workout.categories.includes(category)) &&
      ms >= from * 60_000 &&
      ms <= to * 60_000,
  );

  const links = (
    <>
      <button type="button" className="icon-button" aria-label="Storico" onClick={onHistory}>
        <Icon>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" />
        </Icon>
      </button>
      <button type="button" className="icon-button" aria-label="Impostazioni" onClick={onSettings}>
        <Icon>
          <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
          <circle cx="16" cy="7" r="3" />
          <circle cx="8" cy="17" r="3" />
        </Icon>
      </button>
    </>
  );

  if (workouts.length === 0) {
    return (
      <main className="home" ref={page}>
        <h1 className="sr-only">Home Workout</h1>
        <div className="ask-bar end">{links}</div>
        <p className="empty">Nessun allenamento disponibile. Il catalogo è in costruzione.</p>
      </main>
    );
  }

  return (
    <main className="home" ref={page}>
      <h1 className="sr-only">Home Workout</h1>
      <div className="home-split">
        <section className="home-col ask" aria-label="Ho X minuti">
          <div className="ask-bar">
            <h2 className="ask-title">
              Ho <b>{minutes}</b> minuti
            </h2>
            {links}
          </div>
          <div className="quick" role="group" aria-label="Minuti">
            {MINUTES.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === minutes}
                onClick={() => onChoose({ minutes: value })}
              >
                {value}
              </button>
            ))}
          </div>
          {proposal ? (
            <button type="button" className="pick" onClick={() => onOpen(proposal.workout)}>
              <span className="card-head">
                <span className="card-name">{proposal.workout.name}</span>
                <span className="pick-time">{formatDuration(proposal.plannedMs)}</span>
              </span>
              <WorkoutStrip segments={proposal.segments} />
            </button>
          ) : (
            <p className="pick">Nessun allenamento in questa categoria.</p>
          )}
          <div className="go">
            <Select
              label="Categoria (facoltativa)"
              value={suggestCategory}
              options={[['all', 'Qualsiasi categoria'], ...CATEGORIES]}
              onChange={(value) => onChoose({ suggestCategory: value })}
            />
            <button
              type="button"
              className="start"
              disabled={!proposal}
              onClick={() => onOpen(proposal!.workout)}
            >
              <Icon>
                <path d="M7 4.5v15l12-7.5z" />
              </Icon>
              Inizia
            </button>
          </div>
        </section>
        <div className="home-col" ref={column}>
          <button
            type="button"
            className="jump"
            onClick={() => list.current!.scrollIntoView({ block: 'start' })}
          >
            Tutti gli allenamenti
            <Icon>
              <path d="M5 9l7 7 7-7" />
            </Icon>
          </button>
          <div className="filters" ref={list}>
            <Select
              label="Filtra per categoria"
              value={category}
              options={[['all', 'Tutte le categorie'], ...CATEGORIES]}
              onChange={(value) => onChoose({ category: value })}
            />
            <Select
              label="Filtra per durata"
              value={duration}
              options={(Object.keys(DURATIONS) as DurationFilter[]).map((key) => [
                key,
                DURATIONS[key][0],
              ])}
              onChange={(value) => onChoose({ duration: value })}
            />
          </div>
          <div className="list">
            {shown.map(({ workout, segments, ms }) => (
              <button
                key={workout.id}
                type="button"
                className="card"
                onClick={() => onOpen(workout)}
              >
                <span className="card-head">
                  <span className="card-name">{workout.name}</span>
                  <b className="card-minutes">
                    {Math.round(ms / 60_000)}
                    <small> min</small>
                  </b>
                </span>
                <WorkoutStrip segments={segments} scaleMs={STRIP_SCALE_MS} />
                <span className="line">{workout.description}</span>
                <span className="line">{musclesOf(workout, catalog)}</span>
                <span className="line muted">{factsOf(workout)}</span>
              </button>
            ))}
            {shown.length === 0 && <p className="empty">Nessun allenamento. Cambia i filtri.</p>}
          </div>
        </div>
      </div>
    </main>
  );
}
