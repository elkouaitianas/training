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
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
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
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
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

describe('HistoryScreen: settimana, calendario ed elenco', () => {
  // Martedì 22 dicembre 2026: la settimana va da lunedì 21.
  const mixed = [
    entry({ id: 7, workoutName: 'Oggi A', startedAt: at(2026, 12, 22, 7, 0), durationMs: 90_000 }),
    entry({
      id: 6,
      workoutName: 'Lunedì',
      startedAt: at(2026, 12, 21, 0, 0),
      durationMs: 89_999,
      completed: false,
    }),
    entry({ id: 5, workoutName: 'Domenica', startedAt: at(2026, 12, 20, 23, 59) }),
    entry({ id: 4, workoutName: 'Due A', startedAt: at(2026, 12, 15, 19, 0) }),
    entry({ id: 3, workoutName: 'Due B', startedAt: at(2026, 12, 15, 7, 0), completed: false }),
    entry({ id: 2, workoutName: 'Ottobre', startedAt: at(2026, 10, 5, 9, 0), completed: false }),
    entry({ id: 1, workoutName: 'Ottobre B', startedAt: at(2026, 10, 5, 8, 0), completed: false }),
  ];

  const week = () => document.querySelector('.history-week')!;
  const button = (name: string | RegExp) => screen.getByRole('button', { name });
  const click = (name: string | RegExp) => fireEvent.click(button(name));
  const names = () => screen.queryAllByRole('heading', { level: 3 }).map((h) => h.textContent);
  const titles = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  const heads = () =>
    [...document.querySelectorAll('.history-head')].map((head) => head.textContent);
  const days = () => [...document.querySelectorAll<HTMLElement>('button.history-day')];
  const off = (name: string) => button(name).getAttribute('aria-disabled');

  it('REQ-HIST-02: la settimana conta da lunedì, interrotti compresi, in minuti compiuti', async () => {
    await show(mixed);
    // 90 000 + 89 999 ms: 2 minuti compiuti, non 3. Domenica 20 è fuori.
    expect(week()).toHaveTextContent('Questa settimana2 allenamenti2 minuti');
    expect(week()).not.toHaveTextContent('Ancora');
  });

  it('REQ-HIST-02: al singolare, e a 59 999,6 ms il minuto è compiuto', async () => {
    await show([entry({ durationMs: 59_999.6 })]);
    expect(week()).toHaveTextContent('1 allenamento1 minuto');
  });

  it.each([
    [
      'due la scorsa',
      [at(2026, 12, 14, 0, 0), at(2026, 12, 20, 23, 59), at(2026, 12, 13, 23, 59)],
      'Ancora nessun allenamento.Settimana scorsa: 2.',
    ],
    ['nessuno la scorsa', [at(2026, 12, 13, 23, 59)], 'Ancora nessun allenamento.'],
  ])('REQ-HIST-02: settimana vuota, %s', async (_, starts, text) => {
    await show(starts.map((startedAt, i) => entry({ id: i + 1, startedAt })));
    expect(week().textContent).toBe(`Questa settimana${text}`);
  });

  it('REQ-HIST-02: i giorni con allenamenti sono pulsanti che dicono quanti e se interrotti', async () => {
    await show(mixed);
    expect(days().map((day) => [day.getAttribute('aria-label'), day.dataset['mark']])).toEqual([
      ['Martedì 15, 2 allenamenti, 1 interrotto', 'full'],
      ['Domenica 20, 1 allenamento', 'full'],
      ['Lunedì 21, 1 allenamento, interrotto', 'ring'],
      ['Oggi, 1 allenamento', 'full'],
    ]);
    expect(days().map((day) => day.textContent)).toEqual(['15', '20', '21', '22']);
    expect(document.querySelectorAll('.history-day')).toHaveLength(31);
    click('Mese prima');
    click('Mese prima');
    expect(button('Lunedì 5 ottobre, 2 allenamenti, interrotti').dataset['mark']).toBe('ring');
  });

  it.each([
    ['con allenamenti', mixed],
    ['senza allenamenti', [entry({ startedAt: at(2026, 12, 1, 9, 0) })]],
  ])('REQ-HIST-02: oggi ha un segno proprio, %s', async (_, entries) => {
    await show(entries);
    const today = document.querySelectorAll('[aria-current="date"]');
    expect(today).toHaveLength(1);
    expect(today[0]).toHaveTextContent('22');
  });

  it('REQ-HIST-02: le frecce vanno dal mese più vecchio a quello corrente', async () => {
    await show(mixed);
    expect(titles()).toEqual(['Questa settimana', 'Dicembre', 'Dicembre', 'Ottobre']);
    expect([off('Mese prima'), off('Mese dopo')]).toEqual(['false', 'true']);
    click('Mese dopo');
    expect(titles()[1]).toBe('Dicembre');
    // Novembre è vuoto: l'elenco comincia da ottobre.
    click('Mese prima');
    expect(titles()).toEqual(['Questa settimana', 'Novembre', 'Ottobre']);
    expect([off('Mese prima'), off('Mese dopo')]).toEqual(['false', 'false']);
    button('Mese prima').focus();
    click('Mese prima');
    expect(off('Mese prima')).toBe('true');
    // Il fuoco resta sulla freccia anche quando si spegne.
    expect(document.activeElement).toBe(button('Mese prima'));
    expect(button('Mese prima')).not.toBeDisabled();
    click('Mese prima');
    expect(titles()[1]).toBe('Ottobre');
    click('Mese dopo');
    expect(titles()[1]).toBe('Novembre');
  });

  it('REQ-HIST-02: l’elenco va per mesi dal mese mostrato all’indietro, con il conto', async () => {
    await show(mixed);
    expect(heads()).toEqual(['Dicembre5 allenamenti', 'Ottobre2 allenamenti']);
    expect(names()).toHaveLength(7);
    click('Mese prima');
    expect(heads()).toEqual(['Ottobre2 allenamenti']);
    expect(names()).toEqual(['Ottobre', 'Ottobre B']);
  });

  it('REQ-HIST-02: con l’anno diverso il mese lo dice; un mese con una voce è al singolare', async () => {
    await show([entry({ startedAt: at(2025, 12, 31, 23, 59) })]);
    expect(heads()).toEqual(['Dicembre 20251 allenamento']);
  });

  it('REQ-HIST-02: un tocco sul giorno filtra; il secondo tocco annulla', async () => {
    await show(mixed);
    const day = button(/^Martedì 15/);
    day.focus();
    fireEvent.click(day);
    expect(names()).toEqual(['Due A', 'Due B']);
    expect(day).toHaveAttribute('aria-pressed', 'true');
    expect(days().filter((d) => d.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
    expect(heads()).toEqual(['Martedì 15Mostra tutti']);
    expect(document.activeElement).toBe(day);
    // Un altro giorno prende il posto del primo.
    click(/^Domenica 20/);
    expect(names()).toEqual(['Domenica']);
    click(/^Domenica 20/);
    expect(names()).toHaveLength(7);
    expect(days().some((d) => d.getAttribute('aria-pressed') === 'true')).toBe(false);
  });

  it('REQ-HIST-02: "Mostra tutti" annulla e il fuoco torna al giorno', async () => {
    await show(mixed);
    click(/^Martedì 15/);
    button('Mostra tutti').focus();
    click('Mostra tutti');
    expect(names()).toHaveLength(7);
    expect(document.activeElement).toBe(button(/^Martedì 15/));
    expect(screen.queryByRole('button', { name: 'Mostra tutti' })).toBeNull();
  });

  it('REQ-HIST-02: cambiare mese toglie il filtro', async () => {
    await show(mixed);
    click(/^Martedì 15/);
    click('Mese prima');
    expect(screen.queryByRole('button', { name: 'Mostra tutti' })).toBeNull();
    click('Mese dopo');
    expect(names()).toHaveLength(7);
  });

  it.each([
    [false, 'smooth'],
    [true, 'auto'],
  ])(
    'REQ-HIST-02: scelto un giorno si vede la prima voce (riduci animazioni %s)',
    async (matches, behavior) => {
      const scroll = vi.fn();
      Element.prototype.scrollIntoView = scroll;
      vi.stubGlobal('matchMedia', () => ({ matches }));
      await show(mixed);
      expect(scroll).not.toHaveBeenCalled();
      click(/^Martedì 15/);
      expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: 'nearest', behavior });
      expect(scroll.mock.contexts[0]).toBe(rows()[0]);
      click(/^Martedì 15/);
      expect(scroll).toHaveBeenCalledTimes(1);
      vi.unstubAllGlobals();
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
    },
  );

  it.each([
    ['vuoto', []],
    ['illeggibile', new Error('no')],
  ])('REQ-HIST-02: con lo storico %s non ci sono riquadro né calendario', async (_, entries) => {
    await show(entries as HistoryEntry[]);
    expect(document.querySelector('.history-week')).toBeNull();
    expect(document.querySelector('.history-calendar')).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('REQ-HIST-02: una data futura sta in cima al mese corrente e non rompe le frecce', async () => {
    await show([
      entry({ id: 2, workoutName: 'Domani', startedAt: at(2027, 3, 1, 9, 0) }),
      entry({ id: 1, workoutName: 'Vero' }),
    ]);
    expect(heads()).toEqual(['Marzo 20271 allenamento', 'Dicembre1 allenamento']);
    expect([off('Mese prima'), off('Mese dopo')]).toEqual(['true', 'true']);
  });

  it('REQ-HIST-02: con sole date future la pagina si apre sul mese corrente', async () => {
    await show([entry({ workoutName: 'Domani', startedAt: at(2027, 3, 1, 9, 0) })]);
    expect(names()).toEqual(['Domani']);
    expect([off('Mese prima'), off('Mese dopo')]).toEqual(['true', 'true']);
    expect(week()).toHaveTextContent('Ancora nessun allenamento.');
  });

  it('REQ-HIST-02: 1000 voci sono tutte in elenco e i formattatori non si moltiplicano', async () => {
    const created = vi.spyOn(Intl, 'DateTimeFormat');
    const perCall = vi.spyOn(Date.prototype, 'toLocaleDateString');
    await show(
      Array.from({ length: 1000 }, (_, i) =>
        entry({ id: i + 1, startedAt: at(2026, 12, 22, 7, 0) - i * 86_400_000 }),
      ),
    );
    expect(rows()).toHaveLength(1000);
    expect(created.mock.calls.length).toBeLessThanOrEqual(8);
    expect(perCall).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('REQ-HIST-02: la mezzanotte del primo appartiene al mese nuovo', async () => {
    await show([
      entry({ id: 2, workoutName: 'Dicembre', startedAt: at(2026, 12, 1, 0, 0) }),
      entry({ id: 1, workoutName: 'Novembre', startedAt: at(2026, 11, 30, 23, 59) }),
    ]);
    click('Mese prima');
    expect(names()).toEqual(['Novembre']);
  });

  it('REQ-HIST-02: di domenica la settimana scorsa è quella prima, anche con un solo allenamento', async () => {
    vi.setSystemTime(at(2026, 12, 27, 12, 0));
    await show([entry({ startedAt: at(2026, 12, 20, 12, 0) })]);
    expect(week()).toHaveTextContent('Settimana scorsa: 1.');
  });
});
