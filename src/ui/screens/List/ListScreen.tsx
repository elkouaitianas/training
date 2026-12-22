import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { BodyFigure } from '../../../animation';
import { compile, plannedDurationMs } from '../../../domain/compiler';
import type { Catalog, Category, Workout } from '../../../domain/model';
import { CATEGORIES } from '../Home/categories';
import '../../theme/level.css';
import '../Home/chips.css';
import './list.css';

export type DurationFilter = 'all' | 'short' | 'long';

export interface ListFilters {
  category: Category | 'all';
  duration: DurationFilter;
}

export const LIST_FILTERS: ListFilters = { category: 'all', duration: 'all' };

export interface ListScreenProps {
  /** Già validati. */
  workouts: readonly Workout[];
  catalog: Catalog;
  filters: ListFilters;
  /** Conserva lo scorrimento quando l'elenco si smonta. */
  scrollRef: RefObject<number>;
  onFilter: (change: Partial<ListFilters>) => void;
  onOpen: (workout: Workout) => void;
  onBack: () => void;
}

/** Intervalli in minuti, estremi compresi (REQ-HOME-03, D-018). */
const DURATIONS: [DurationFilter, string, number, number][] = [
  ['all', 'Ogni durata', 0, Infinity],
  ['short', '10–15 min', 10, 15],
  ['long', '20–30 min', 20, 30],
];

/** Posa della figura ferma: a circa metà del movimento, come nel prototipo. */
const STILL_PHASE = 0.48;

/** "Tutti gli allenamenti": filtri ed elenco, con voce di cronologia propria. */
export function ListScreen({
  workouts,
  catalog,
  filters,
  scrollRef,
  onFilter,
  onOpen,
  onBack,
}: ListScreenProps) {
  const page = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const main = page.current!;
    // Al ritorno le file di pastiglie ripartono da sinistra: porta in vista quelle scelte.
    for (const chip of main.querySelectorAll('[aria-pressed="true"]')) {
      // `?.` sul metodo: jsdom non lo ha.
      chip.scrollIntoView?.({ block: 'nearest' });
    }
    // Dopo: `scrollIntoView` può muovere anche la pagina.
    main.scrollTop = scrollRef.current;
    return () => {
      scrollRef.current = main.scrollTop;
    };
  }, [scrollRef]);
  const rows = useMemo(
    () =>
      workouts.map((workout) => ({
        workout,
        ms: plannedDurationMs(compile(workout, catalog)),
      })),
    [workouts, catalog],
  );
  const [, , from, to] = DURATIONS.find(([key]) => key === filters.duration)!;
  const shown = rows.filter(
    ({ workout, ms }) =>
      (filters.category === 'all' || workout.categories.includes(filters.category)) &&
      ms >= from * 60_000 &&
      ms <= to * 60_000,
  );

  return (
    <main className="all-list l-empty" ref={page}>
      <header>
        <h1>Tutti gli allenamenti</h1>
        <button type="button" className="all-close" onClick={onBack}>
          Chiudi
        </button>
      </header>
      <div className="all-chips" role="group" aria-label="Categoria">
        {CATEGORIES.map(([key, name]) => (
          <button
            key={key}
            type="button"
            className="level-chip"
            aria-pressed={filters.category === key}
            onClick={() => onFilter({ category: key })}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="all-chips" role="group" aria-label="Durata">
        {DURATIONS.map(([key, name]) => (
          <button
            key={key}
            type="button"
            className="level-chip"
            aria-pressed={filters.duration === key}
            onClick={() => onFilter({ duration: key })}
          >
            {name}
          </button>
        ))}
      </div>
      {shown.length === 0 && (
        <p className="all-empty" role="status">
          Nessun allenamento con questi filtri. Cambia durata o categoria.
        </p>
      )}
      <ul>
        {shown.map(({ workout, ms }) => (
          <li key={workout.id}>
            <button type="button" className="all-row" onClick={() => onOpen(workout)}>
              <span className="all-figure">
                <BodyFigure
                  clip={catalog[workout.blocks[0]!.steps[0]!.exerciseId]!.animation}
                  phase={STILL_PHASE}
                  hot={false}
                />
              </span>
              <span>
                <b>{workout.name}</b> {Math.round(ms / 60_000)} minuti
              </span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
