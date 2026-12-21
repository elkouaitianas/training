import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Catalog, Category, Exercise, Workout } from '../../../domain/model';
import { HOME_CHOICES, HomeScreen, type HomeScreenProps } from './HomeScreen';

afterEach(cleanup);

const exercise = (muscles: string[]) => ({ muscles, secondsPerRep: 2.5 }) as Exercise;
const catalog: Catalog = {
  squat: exercise(['Gambe', 'Glutei']),
  plank: exercise(['Core', 'glutei']),
};

function workout(id: string, over: Partial<Workout> = {}): Workout {
  return {
    id,
    name: `Nome ${id}`,
    description: `Descrizione ${id}`,
    categories: ['core'],
    level: 'principiante',
    equipment: 'tappetino',
    countdownSec: 0,
    transitionSec: 5,
    blocks: [
      {
        rounds: 1,
        steps: [{ kind: 'time', exerciseId: 'plank', seconds: 90 }],
        restBetweenStepsSec: 0,
        restBetweenRoundsSec: 30,
      },
    ],
    ...over,
  };
}

/** Workout di durata calcolata esatta: passi a tempo (max 600 s) e transizioni da 5 s. */
function lasting(seconds: number, category: Category = 'core'): Workout {
  const steps: Workout['blocks'][number]['steps'] = [];
  for (let left = seconds; left > 0; left -= 5) {
    const part = Math.min(left, 600);
    steps.push({ kind: 'time', exerciseId: 'plank', seconds: part });
    left -= part;
    if (left === 0) break;
  }
  const base = workout(`s${seconds}`, { categories: [category] });
  return { ...base, blocks: [{ ...base.blocks[0]!, steps }] };
}

function show(workouts: Workout[], over: Partial<HomeScreenProps> = {}) {
  const spies = { onOpen: vi.fn(), onHistory: vi.fn(), onSettings: vi.fn() };
  function Home() {
    const [choices, setChoices] = useState(over.choices ?? HOME_CHOICES);
    return (
      <HomeScreen
        workouts={workouts}
        catalog={catalog}
        choices={choices}
        scrollRef={{ current: { page: 0, list: 0 } }}
        onChoose={(change) => setChoices({ ...choices, ...change })}
        {...spies}
      />
    );
  }
  render(<Home />);
  return spies;
}

const cards = () => [...document.querySelectorAll<HTMLElement>('.card')];
const names = () => cards().map((c) => c.querySelector('.card-name')!.textContent);
const choose = (label: string, value: string) =>
  fireEvent.change(screen.getByRole('combobox', { name: label }), { target: { value } });
const button = (name: string) => screen.getByRole('button', { name });
const pick = () => document.querySelector<HTMLElement>('.pick')!;
const options = (label: string) =>
  [...screen.getByRole<HTMLSelectElement>('combobox', { name: label }).options].map((o) => o.text);

describe('HomeScreen', () => {
  it('REQ-HOME-04: la scheda mostra i sette campi', () => {
    const base = workout('a');
    show([
      {
        ...base,
        name: 'Gambe base',
        description: 'Gambe e glutei',
        level: 'intermedio',
        countdownSec: 3,
        blocks: [
          {
            ...base.blocks[0]!,
            rounds: 2,
            steps: [
              { kind: 'reps', exerciseId: 'squat', reps: 12 },
              { kind: 'time', exerciseId: 'plank', seconds: 45 },
            ],
          },
        ],
      },
    ]);
    const card = within(cards()[0]!);
    expect(card.getByText('Gambe base')).toBeInTheDocument();
    // 3 + 30 + 5 + 45 + 25 + 5 + 30 + 5 + 45 = 193 s: 3 minuti.
    expect(cards()[0]!.querySelector('.card-minutes')!.textContent).toBe('3 min');
    expect(card.getByText('Gambe e glutei')).toBeInTheDocument();
    expect(card.getByText('Gambe, glutei, core')).toBeInTheDocument();
    expect(card.getByText('2 esercizi, livello intermedio, con tappetino')).toBeInTheDocument();
    expect(cards()[0]!.querySelectorAll('rect')).toHaveLength(9);
    expect(cards()[0]!.querySelector('svg')).toHaveAttribute('viewBox', '0 0 1500000 12');
  });

  it('REQ-HOME-04 / REQ-WK-05: minuti arrotondati, un esercizio, nessuna attrezzatura, livelli', () => {
    show([workout('a', { equipment: 'nessuna' }), workout('b', { level: 'avanzato' })]);
    expect(cards()[0]!.querySelector('.card-minutes')!.textContent).toBe('2 min');
    expect(cards()[0]!).toHaveTextContent(
      '1 esercizio, livello principiante, attrezzatura: nessuna',
    );
    expect(cards()[1]!).toHaveTextContent('1 esercizio, livello avanzato, con tappetino');
  });

  it('REQ-HOME-02: filtra per categoria, anche con più categorie', () => {
    show([
      workout('a', { categories: ['core'] }),
      workout('b', { categories: ['cardio', 'full-body'] }),
    ]);
    expect(options('Filtra per categoria')).toEqual([
      'Tutte le categorie',
      'Full Body',
      'Parte alta',
      'Parte bassa',
      'Core',
      'Cardio',
      'Mobilità',
    ]);
    expect(names()).toEqual(['Nome a', 'Nome b']);
    choose('Filtra per categoria', 'full-body');
    expect(names()).toEqual(['Nome b']);
    choose('Filtra per categoria', 'mobilita');
    expect(names()).toEqual([]);
    expect(screen.getByText('Nessun allenamento. Cambia i filtri.')).toBeInTheDocument();
    choose('Filtra per categoria', 'all');
    expect(names()).toEqual(['Nome a', 'Nome b']);
    expect(screen.queryByText('Nessun allenamento. Cambia i filtri.')).toBeNull();
  });

  it('REQ-HOME-03: 10–15 e 20–30 minuti, estremi compresi', () => {
    show([599, 600, 900, 901, 1199, 1200, 1800, 1801].map((s) => lasting(s)));
    expect(options('Filtra per durata')).toEqual(['Ogni durata', '10–15 min', '20–30 min']);
    expect(names()).toHaveLength(8);
    choose('Filtra per durata', 'short');
    expect(names()).toEqual(['Nome s600', 'Nome s900']);
    choose('Filtra per durata', 'long');
    expect(names()).toEqual(['Nome s1200', 'Nome s1800']);
    choose('Filtra per durata', 'all');
    expect(names()).toHaveLength(8);
  });

  it('REQ-HOME-02 / REQ-HOME-03: i due filtri valgono insieme', () => {
    show([lasting(600, 'core'), lasting(700, 'cardio'), lasting(1300, 'cardio')]);
    choose('Filtra per categoria', 'cardio');
    choose('Filtra per durata', 'short');
    expect(names()).toEqual(['Nome s700']);
  });

  it('REQ-HOME-05 / REQ-SUG-01: "Ho X minuti" propone con suggest e adatta i giri', () => {
    const { onOpen } = show([workout('a')]);
    const title = () => screen.getByRole('heading', { level: 2 }).textContent;
    expect(title()).toBe('Ho 20 minuti');
    expect(
      within(screen.getByRole('group', { name: 'Minuti' }))
        .getAllByRole('button')
        .map((b) => [b.textContent, b.getAttribute('aria-pressed')]),
    ).toEqual([
      ['10', 'false'],
      ['15', 'false'],
      ['20', 'true'],
      ['25', 'false'],
      ['30', 'false'],
    ]);
    // Giri da 1 a 5: 5 giri = 90 x 5 + 30 x 4 = 570 s (il più vicino a 20 minuti).
    expect(pick()).toHaveTextContent('Nome a');
    expect(pick()).toHaveTextContent('09:30');
    // La striscia della proposta usa i giri adattati e la sua durata.
    expect(pick().querySelectorAll('rect[data-kind="exercise"]')).toHaveLength(5);
    expect(pick().querySelector('svg')).toHaveAttribute('viewBox', '0 0 570000 12');
    fireEvent.click(pick());
    fireEvent.click(button('Inizia'));
    expect(onOpen).toHaveBeenCalledTimes(2);
    for (const [proposed] of onOpen.mock.calls) {
      expect(proposed).toMatchObject({ id: 'a', blocks: [{ rounds: 5 }] });
    }
  });

  it('REQ-SUG-01: i minuti e la categoria facoltativa cambiano la proposta', () => {
    const { onOpen } = show([lasting(600, 'core'), lasting(1500, 'cardio')]);
    expect(options('Categoria (facoltativa)')[0]).toBe('Qualsiasi categoria');
    fireEvent.click(button('10'));
    expect(pick()).toHaveTextContent('Nome s600');
    expect(button('10')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button('25'));
    expect(pick()).toHaveTextContent('Nome s1500');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Ho 25 minuti');
    choose('Categoria (facoltativa)', 'core');
    expect(pick()).toHaveTextContent('Nome s600');
    fireEvent.click(button('Inizia'));
    expect(onOpen.mock.calls[0]![0].id).toBe('s600');
    // La categoria della proposta non filtra l'elenco.
    expect(names()).toHaveLength(2);

    choose('Categoria (facoltativa)', 'mobilita');
    expect(pick()).toHaveTextContent('Nessun allenamento in questa categoria.');
    expect(button('Inizia')).toBeDisabled();
    choose('Categoria (facoltativa)', 'all');
    expect(button('Inizia')).toBeEnabled();
  });

  it('REQ-HOME-01: un tocco su una scheda apre il workout originale', () => {
    const second = workout('b');
    const { onOpen } = show([workout('a'), second]);
    fireEvent.click(cards()[1]!);
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(second);
  });

  it('REQ-HOME-05: "Tutti gli allenamenti" porta ai filtri e all\'elenco', () => {
    const scroll = vi.fn();
    show([workout('a')]);
    const filters = document.querySelector<HTMLElement>('.filters')!;
    filters.scrollIntoView = scroll;
    fireEvent.click(button('Tutti gli allenamenti'));
    expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: 'start' });
  });

  it.each([[[workout('a')]], [[]]])('REQ-HOME-06: storico e impostazioni (%#)', (workouts) => {
    const { onHistory, onSettings } = show(workouts);
    fireEvent.click(button('Storico'));
    expect(onHistory).toHaveBeenCalledOnce();
    expect(onSettings).not.toHaveBeenCalled();
    fireEvent.click(button('Impostazioni'));
    expect(onSettings).toHaveBeenCalledOnce();
  });

  it('REQ-HOME-01: con il catalogo vuoto mostra uno stato vuoto chiaro', () => {
    show([]);
    expect(screen.getByRole('heading', { name: 'Home Workout' })).toBeInTheDocument();
    expect(
      screen.getByText('Nessun allenamento disponibile. Il catalogo è in costruzione.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Inizia' })).toBeNull();
    expect(screen.queryAllByRole('combobox')).toHaveLength(0);
  });
});
