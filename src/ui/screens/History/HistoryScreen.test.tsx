import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG } from '../../../content';
import { compile, plannedDurationMs } from '../../../domain/compiler';
import {
  createHistoryRepo,
  openDatabase,
  type HistoryEntry,
  type HistoryRepo,
} from '../../../storage';
import { HistoryScreen } from './HistoryScreen';

const workout = CATALOG.workouts[0]!;
const segments = compile(workout, CATALOG.exercises);
const plannedMs = plannedDurationMs(segments);

/** Ora locale: il test non dipende dal fuso. */
const at = (year: number, month: number, day: number, hours: number, minutes: number) =>
  new Date(year, month - 1, day, hours, minutes).getTime();

const entry = (change: Partial<Record<keyof HistoryEntry, unknown>>) =>
  ({
    id: 1,
    workoutId: workout.id,
    workoutName: workout.name,
    startedAt: at(2026, 12, 22, 7, 40),
    durationMs: 693_000,
    completed: true,
    roundsCompleted: 3,
    exercisesCompleted: 15,
    ...change,
  }) as HistoryEntry;

const onBack = vi.fn();
async function show(entries: HistoryEntry[] | Error) {
  const history: HistoryRepo = {
    add: vi.fn(),
    finish: vi.fn(),
    list: () => (entries instanceof Error ? Promise.reject(entries) : Promise.resolve(entries)),
  };
  render(
    <HistoryScreen
      history={history}
      workouts={CATALOG.workouts}
      catalog={CATALOG.exercises}
      onBack={onBack}
    />,
  );
  await act(async () => {});
}
const rows = () => screen.queryAllByRole('listitem');
const widths = (selector: string) =>
  [...document.querySelectorAll(`${selector} rect`)].map((r) => Number(r.getAttribute('width')));
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at(2026, 12, 22, 20, 0));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('HistoryScreen', () => {
  it('REQ-HIST-01: ogni voce ha nome, durata, data e stato', async () => {
    await show([
      entry({ id: 2, workoutName: 'Nuovo' }),
      entry({ id: 3, workoutName: 'Sabato', startedAt: at(2026, 12, 19, 18, 5) }),
      entry({ id: 4, workoutName: 'Novembre', startedAt: at(2026, 11, 22, 10, 0) }),
      entry({ id: 1, workoutName: 'Vecchio', startedAt: at(2025, 11, 3, 9, 5), completed: false }),
      entry({ id: 5, workoutName: 'Anno', startedAt: at(2025, 12, 22, 7, 40) }),
    ]);
    expect(rows().map((row) => row.textContent)).toEqual([
      'Nuovo11:33Oggi, 07:40Completato',
      'Sabato11:33Sabato 19, 18:05Completato',
      'Novembre11:33Domenica 22 novembre, 10:00Completato',
      'Vecchio11:33Lunedì 3 novembre 2025, 09:05Interrotto',
      'Anno11:33Lunedì 22 dicembre 2025, 07:40Completato',
    ]);
  });

  it('REQ-HIST-01: con lo storico vero la voce più recente è la prima', async () => {
    const repo = createHistoryRepo(openDatabase('history-screen'));
    for (const [name, day] of [
      ['Ieri', 21],
      ['Oggi', 22],
      ['Sabato', 19],
    ] as const) {
      await repo.add(
        entry({ workoutName: name, startedAt: at(2026, 12, day, 8, 0), id: undefined }),
      );
    }
    render(
      <HistoryScreen history={repo} workouts={[]} catalog={CATALOG.exercises} onBack={onBack} />,
    );
    await screen.findAllByRole('listitem');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Oggi',
      'Ieri',
      'Sabato',
    ]);
  });

  it.each([
    [11_499.9, '00:11'],
    [11_500, '00:12'],
    [59_999.6, '01:00'],
  ])('REQ-HIST-01: la durata %s ms è arrotondata al secondo', async (durationMs, text) => {
    await show([entry({ durationMs })]);
    expect(rows()[0]).toHaveTextContent(text);
  });

  it('usa il nome salvato; senza nome, un testo neutro e nessuna striscia fuori catalogo', async () => {
    await show([
      entry({ id: 1, workoutId: 'sparito', workoutName: 'Il mio vecchio' }),
      entry({ id: 2, workoutId: 'sparito', workoutName: '', startedAt: 0 }),
    ]);
    expect(rows()[0]).toHaveTextContent('Il mio vecchio');
    expect(screen.getAllByRole('heading', { level: 2 })[1]).toHaveTextContent('Allenamento');
    expect(document.querySelector('svg rect')).toBeNull();
  });

  it('la striscia di un allenamento interrotto si ferma alla durata reale', async () => {
    const durationMs = segments[0]!.durationMs + 1000;
    await show([entry({ completed: false, durationMs })]);
    expect(widths('.history-todo')).toEqual(segments.map((s) => s.durationMs));
    expect(widths('.history-done')).toEqual([segments[0]!.durationMs, 1000]);
    const done = document.querySelector('.history-done svg')!;
    expect(done.getAttribute('viewBox')).toBe(`0 0 ${plannedMs} 12`);
  });

  it('la striscia di un allenamento completato è intera', async () => {
    await show([entry({ durationMs: 1000 })]);
    expect(sum(widths('.history-done'))).toBe(plannedMs);
  });

  it('senza voci mostra lo stato vuoto', async () => {
    await show([]);
    expect(screen.getByText(/Nessun allenamento nello storico/)).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('se la lettura fallisce lo dice', async () => {
    await show(new Error('no'));
    expect(screen.getByText(/non si può leggere/)).toBeInTheDocument();
    expect(screen.queryByText(/Nessun allenamento/)).toBeNull();
  });

  it('Indietro chiama onBack', async () => {
    await show([]);
    fireEvent.click(screen.getByRole('button', { name: 'Indietro' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
