import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BodyFigure } from '../../../animation';
import { CATALOG } from '../../../content';
import type { Category, Workout } from '../../../domain/model';
import { LIST_FILTERS, ListScreen } from './ListScreen';

afterEach(cleanup);

const catalog = CATALOG.exercises;

/** Workout di durata calcolata esatta: passi a tempo (max 600 s) e transizioni da 5 s. */
function lasting(seconds: number, ...categories: Category[]): Workout {
  const steps: Workout['blocks'][number]['steps'] = [];
  for (let left = seconds; left > 0; left -= 5) {
    const part = Math.min(left, 600);
    steps.push({ kind: 'time', exerciseId: 'squat', seconds: part });
    left -= part;
    if (left === 0) break;
  }
  return {
    id: `s${seconds}`,
    name: `Nome s${seconds}`,
    description: 'Descrizione',
    categories: categories.length ? categories : ['core'],
    level: 'principiante',
    equipment: 'tappetino',
    countdownSec: 0,
    transitionSec: 5,
    blocks: [{ rounds: 1, steps, restBetweenStepsSec: 0, restBetweenRoundsSec: 30 }],
  };
}

function show(workouts: Workout[], scroll = 0) {
  const spies = { onOpen: vi.fn(), onBack: vi.fn() };
  const scrollRef = { current: scroll };
  function List() {
    const [filters, setFilters] = useState(LIST_FILTERS);
    return (
      <ListScreen
        {...spies}
        workouts={workouts}
        catalog={catalog}
        filters={filters}
        scrollRef={scrollRef}
        onFilter={(change) => setFilters((now) => ({ ...now, ...change }))}
      />
    );
  }
  const { unmount } = render(<List />);
  return { ...spies, scrollRef, unmount };
}

const rows = () => [...document.querySelectorAll<HTMLElement>('.all-row')];
const names = () => rows().map((row) => row.querySelector('b')!.textContent);
const group = (name: string) => within(screen.getByRole('group', { name }));
const chips = (name: string) =>
  group(name)
    .getAllByRole('button')
    .map((b) => [b.textContent, b.getAttribute('aria-pressed')]);
const choose = (name: string, chip: string) =>
  fireEvent.click(group(name).getByRole('button', { name: chip }));
const empty = 'Nessun allenamento con questi filtri. Cambia durata o categoria.';

describe('ListScreen', () => {
  it('REQ-HOME-04: ogni riga ha figura ferma, nome e durata, e nient’altro', () => {
    show([lasting(193)]);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Tutti gli allenamenti');
    // 193 s: 3 minuti, arrotondati al più vicino.
    expect(rows()[0]!.textContent).toBe('Nome s193 3 minuti');
    const squat = render(
      <BodyFigure clip={catalog['squat']!.animation} phase={0.48} hot={false} />,
    );
    expect(rows()[0]!.querySelector('svg')!.outerHTML).toBe(squat.container.innerHTML);
  });

  it('REQ-HOME-04 / REQ-WK-05: i minuti si arrotondano', () => {
    show([lasting(209), lasting(211)]);
    expect(rows()[0]!.textContent).toContain('3 minuti');
    expect(rows()[1]!.textContent).toContain('4 minuti');
  });

  it('REQ-HOME-02: filtra per categoria, anche con più categorie', () => {
    show([lasting(600, 'core'), lasting(700, 'cardio', 'full-body')]);
    expect(chips('Categoria').map(([name]) => name)).toEqual([
      'Tutti',
      'Full Body',
      'Parte alta',
      'Parte bassa',
      'Core',
      'Cardio',
      'Mobilità',
    ]);
    expect(names()).toEqual(['Nome s600', 'Nome s700']);
    choose('Categoria', 'Full Body');
    expect(names()).toEqual(['Nome s700']);
    expect(chips('Categoria')[1]).toEqual(['Full Body', 'true']);
    expect(screen.queryByText(empty)).toBeNull();
    choose('Categoria', 'Mobilità');
    expect(names()).toEqual([]);
    expect(screen.getByRole('status')).toHaveTextContent(empty);
    choose('Categoria', 'Tutti');
    expect(names()).toHaveLength(2);
  });

  it('REQ-HOME-03: 10–15 e 20–30 minuti, estremi compresi', () => {
    show([599, 600, 900, 901, 1199, 1200, 1800, 1801].map((s) => lasting(s)));
    expect(chips('Durata')).toEqual([
      ['Ogni durata', 'true'],
      ['10–15 min', 'false'],
      ['20–30 min', 'false'],
    ]);
    expect(names()).toHaveLength(8);
    choose('Durata', '10–15 min');
    expect(names()).toEqual(['Nome s600', 'Nome s900']);
    choose('Durata', '20–30 min');
    expect(names()).toEqual(['Nome s1200', 'Nome s1800']);
    choose('Durata', 'Ogni durata');
    expect(names()).toHaveLength(8);
  });

  it('REQ-HOME-02 / REQ-HOME-03: i due filtri valgono insieme', () => {
    show([lasting(600, 'core'), lasting(700, 'cardio'), lasting(1300, 'cardio')]);
    choose('Categoria', 'Cardio');
    choose('Durata', '10–15 min');
    expect(names()).toEqual(['Nome s700']);
  });

  it('REQ-PRE-01: una riga apre il workout originale; Chiudi torna indietro', () => {
    const second = lasting(700);
    const { onOpen, onBack } = show([lasting(600), second]);
    fireEvent.click(rows()[1]!);
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(second);
    expect(onBack).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Chiudi' }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('REQ-HOME-01: riprende lo scorrimento e lo conserva', () => {
    const { scrollRef, unmount } = show([lasting(600)], 45);
    const page = document.querySelector('main')!;
    expect(page.scrollTop).toBe(45);
    page.scrollTop = 80;
    unmount();
    expect(scrollRef.current).toBe(80);
  });
});
