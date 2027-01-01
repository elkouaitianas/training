import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG } from '../../../content';
import {
  createHistoryRepo,
  openDatabase,
  type HistoryEntry,
  type HistoryRepo,
} from '../../../storage';
import { SummaryScreen } from '../Summary';
import { HistoryScreen } from './HistoryScreen';

const workout = CATALOG.workouts[0]!;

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
  render(<HistoryScreen history={history} onBack={onBack} />);
  await act(async () => {});
}
const rows = () => screen.queryAllByRole('listitem');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(at(2026, 12, 22, 20, 0));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('HistoryScreen', () => {
  it('REQ-HIST-01: ogni voce ha nome, data, durata; lo stato è scritto se interrotto', async () => {
    await show([
      entry({ id: 2, workoutName: 'Nuovo' }),
      entry({ id: 3, workoutName: 'Sabato', startedAt: at(2026, 12, 19, 18, 5) }),
      entry({ id: 4, workoutName: 'Novembre', startedAt: at(2026, 11, 22, 10, 0) }),
      entry({ id: 1, workoutName: 'Vecchio', startedAt: at(2025, 11, 3, 9, 5), completed: false }),
      entry({ id: 5, workoutName: 'Anno', startedAt: at(2025, 12, 22, 7, 40) }),
    ]);
    expect(rows().map((row) => row.textContent)).toEqual([
      'NuovoOggi, 07:4011:33',
      'SabatoSabato 19, 18:0511:33',
      'NovembreDomenica 22 novembre, 10:0011:33',
      'VecchioLunedì 3 novembre 2025, 09:05Interrotto11:33',
      'AnnoLunedì 22 dicembre 2025, 07:4011:33',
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
    render(<HistoryScreen history={repo} onBack={onBack} />);
    await screen.findAllByRole('listitem');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Oggi',
      'Ieri',
      'Sabato',
    ]);
  });

  it.each([
    [11_499.9, '00:11'],
    [11_500, '00:11'],
    [12_200, '00:12'],
    [12_700, '00:12'],
    [59_999.4, '00:59'],
    [59_999.6, '01:00'],
    [309_999.999_9, '05:10'],
    [4_503_000, '75:03'],
    [7_500_000, '125:00'],
  ])('REQ-HIST-01: di %s ms mostra solo i secondi compiuti', async (durationMs, text) => {
    await show([entry({ durationMs })]);
    expect(rows()[0]).toHaveTextContent(text);
    // Con una sola voce non c'è il messaggio di storico vuoto.
    expect(screen.queryByText(/Nessun allenamento/)).toBeNull();
  });

  it.each([12_200, 12_700, 309_999.999_9, 59_999.4])(
    'REQ-RUN-15 / REQ-HIST-01: %s ms, riepilogo e storico mostrano la stessa durata',
    async (durationMs) => {
      await show([entry({ durationMs })]);
      const stored = document.querySelector('.history-time')!.textContent;
      cleanup();
      render(
        <SummaryScreen
          name={workout.name}
          summary={{ durationMs, exercisesCompleted: 0, roundsCompleted: 0, completed: false }}
          onExit={vi.fn()}
        />,
      );
      expect(document.querySelector('.summary-time')!.lastChild!.textContent).toBe(stored);
    },
  );

  it('REQ-HIST-01: usa il nome salvato anche fuori catalogo; senza nome, un testo neutro', async () => {
    await show([
      entry({ id: 1, workoutId: 'sparito', workoutName: 'Il mio vecchio' }),
      entry({ id: 2, workoutId: 'sparito', workoutName: '' }),
    ]);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Il mio vecchio',
      'Allenamento',
    ]);
    // Nessuna striscia: nel prototipo lo storico non disegna nulla.
    expect(document.querySelectorAll('li svg')).toHaveLength(0);
  });

  it("REQ-HIST-01: 200 voci sono tutte nell'elenco", async () => {
    await show(Array.from({ length: 200 }, (_, i) => entry({ id: i + 1 })));
    expect(rows()).toHaveLength(200);
  });

  it('REQ-HIST-01: senza voci mostra lo stato vuoto', async () => {
    await show([]);
    expect(screen.getByText(/Nessun allenamento nello storico/)).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it.each([
    ['pieno', [entry({ id: 1 })]],
    ['vuoto', []],
  ])('REQ-HIST-01: con lo storico %s non c’è il messaggio di errore', async (_, entries) => {
    await show(entries);
    expect(screen.queryByText(/non si può leggere/)).toBeNull();
  });

  it('REQ-HIST-01: se la lettura fallisce lo dice', async () => {
    await show(new Error('no'));
    expect(screen.getByText(/non si può leggere/)).toBeInTheDocument();
    expect(screen.queryByText(/Nessun allenamento/)).toBeNull();
  });

  it('REQ-UI-02: Indietro chiama onBack', async () => {
    await show([]);
    fireEvent.click(screen.getByRole('button', { name: 'Indietro' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
