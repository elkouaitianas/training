import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG } from '../content';
import type { Catalog, Workout } from '../domain/model';
import type { Feedback } from '../feedback';
import {
  createHistoryRepo,
  createSettingsRepo,
  DEFAULT_SETTINGS,
  openDatabase,
  type HistoryRepo,
} from '../storage';
import { App } from './App';

let feedback: Feedback;
let history: HistoryRepo;
beforeEach(async () => {
  window.history.replaceState(null, '');
  await openDatabase().history.clear();
  await openDatabase().settings.clear();
  feedback = { unlock: vi.fn(() => Promise.resolve()), handle: vi.fn(), stop: vi.fn() };
  history = {
    add: vi.fn(() => Promise.resolve(1)),
    finish: vi.fn(() => Promise.resolve()),
    list: vi.fn(() => Promise.resolve([])),
  };
});
afterEach(cleanup);

const catalog: Catalog = {
  plank: { ...CATALOG.exercises['plank']!, muscles: ['Core'], secondsPerRep: 2 },
};
const workout: Workout = {
  id: 'core',
  name: 'Core breve',
  description: 'Addome controllato',
  categories: ['core'],
  level: 'principiante',
  equipment: 'tappetino',
  countdownSec: 3,
  transitionSec: 5,
  blocks: [
    {
      rounds: 4,
      steps: [{ kind: 'time', exerciseId: 'plank', seconds: 30 }],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 30,
    },
  ],
};

const show = () =>
  render(<App workouts={[workout]} catalog={catalog} history={history} feedback={feedback} />);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const title = () => screen.getByRole('heading', { level: 1 }).textContent;
/** `history.back` è asincrono: aspetta l'evento. */
const androidBack = () =>
  act(
    () =>
      new Promise<void>((resolve) => {
        window.addEventListener('popstate', () => resolve(), { once: true });
        window.history.back();
      }),
  );

describe('App', () => {
  it("REQ-HOME-01: all'apertura mostra subito l'elenco, senza schermate intermedie", () => {
    show();
    expect(title()).toBe('Home Workout');
    expect(screen.getByRole('button', { name: /Addome controllato/ })).toBeInTheDocument();
  });

  it('REQ-HOME-01: senza dati mostra lo stato vuoto', () => {
    render(<App workouts={[]} />);
    expect(title()).toBe('Home Workout');
    expect(screen.getByText(/Nessun allenamento disponibile/)).toBeInTheDocument();
  });

  it.each([/Addome controllato/, 'Inizia'])(
    'REQ-SUG-01: %s apre "prima della partenza" e Indietro torna alla home',
    async (name) => {
      show();
      click(name);
      expect(title()).toBe('Core breve');
      expect(screen.getByRole('button', { name: /Plank/ })).toHaveTextContent('30 s');
      click('Indietro');
      await act(() => new Promise((resolve) => window.addEventListener('popstate', resolve)));
      expect(title()).toBe('Home Workout');
    },
  );

  it.each(['Storico', 'Impostazioni'])(
    'REQ-HOME-06: %s si apre e il tasto Indietro di Android torna alla home',
    async (name) => {
      show();
      click(name);
      expect(title()).toBe(name);
      await androidBack();
      expect(title()).toBe('Home Workout');
      click(name);
      click('Indietro');
      await act(() => new Promise((resolve) => window.addEventListener('popstate', resolve)));
      expect(title()).toBe('Home Workout');
    },
  );

  it('REQ-HOME-01: al ritorno da "prima della partenza" l\'elenco è dove era', async () => {
    show();
    const scrolled = () =>
      [...document.querySelectorAll('.home, .home-col:not(.ask)')].map((el) => el.scrollTop);
    expect(scrolled()).toEqual([0, 0]);
    document.querySelector('.home')!.scrollTop = 120;
    document.querySelector('.home-col:not(.ask)')!.scrollTop = 45;
    click(/Addome controllato/);
    expect(scrolled()).toEqual([]);
    await androidBack();
    expect(scrolled()).toEqual([120, 45]);
  });

  it('REQ-HOME-02 / REQ-HOME-05: le scelte della home restano dopo Indietro', async () => {
    show();
    click('30');
    const filter = () => screen.getByRole<HTMLSelectElement>('combobox', { name: /categoria$/ });
    fireEvent.change(filter(), { target: { value: 'core' } });
    click('Storico');
    await androidBack();
    expect(screen.getByRole('button', { name: '30' })).toHaveAttribute('aria-pressed', 'true');
    expect(filter()).toHaveValue('core');
  });

  const heading = () => screen.queryByRole('heading', { level: 1 })?.textContent;
  const running = () => document.querySelector('main.run') !== null;
  const entry = () => (window.history.state as { screen: string }).screen;
  /** Indietro durante la sessione: la cronologia va indietro e poi torna avanti. */
  const backInSession = async () => {
    const seen: string[] = [];
    const record = (event: PopStateEvent) => seen.push((event.state as { screen: string }).screen);
    window.addEventListener('popstate', record);
    await act(async () => {
      window.history.back();
      await vi.waitFor(() => expect(seen).toEqual(['prestart', 'session']));
    });
    window.removeEventListener('popstate', record);
  };
  const start = async () => {
    show();
    click(/Addome controllato/);
    click('Inizia');
    await act(async () => {});
  };

  it('REQ-RUN-09: Indietro mette in pausa e non chiude la sessione', async () => {
    const push = vi.spyOn(window.history, 'pushState');
    await start();
    expect(running()).toBe(true);
    expect(entry()).toBe('session');
    expect(push.mock.calls.map(([state]) => (state as { screen: string }).screen)).toEqual([
      'prestart',
      'session',
    ]);

    await backInSession();
    expect(heading()).toBe('In pausa');
    // Ancora Indietro: resta in pausa, senza voci di cronologia aggiunte.
    await backInSession();
    expect(heading()).toBe('In pausa');
    expect(push).toHaveBeenCalledTimes(2);

    click('Riprendi');
    expect(running()).toBe(true);
    await backInSession();
    expect(heading()).toBe('In pausa');
    expect(history.add).toHaveBeenCalledTimes(1);
    push.mockRestore();
  });

  it.each(['Fine', 'Indietro di Android'])(
    'REQ-RUN-09 / REQ-RUN-15: dal riepilogo, %s porta alla home',
    async (exit) => {
      await start();
      await backInSession();
      click('Termina allenamento');
      click('Sì, termina');
      await act(async () => {});
      expect(heading()).toBe('Allenamento interrotto');
      await act(async () => {
        if (exit === 'Fine') click('Fine');
        else window.history.back();
        await vi.waitFor(() => expect(entry()).toBe('home'));
      });
      expect(heading()).toBe('Home Workout');
      // La navigazione torna normale.
      click('Storico');
      await androidBack();
      expect(heading()).toBe('Home Workout');
    },
  );

  it('REQ-HIST-01 / REQ-HOME-01: senza proprietà usa il catalogo e lo storico veri', async () => {
    render(<App />);
    expect(document.querySelectorAll('.card')).toHaveLength(12);
    click(/Corpo intero rapido.*Tutto il corpo|Corpo intero rapido.*livello/);
    expect(title()).toBe('Corpo intero rapido');
    click('Inizia');
    await act(async () => {
      await vi.waitFor(async () =>
        expect(await createHistoryRepo(openDatabase()).list()).toMatchObject([
          { workoutName: 'Corpo intero rapido' },
        ]),
      );
    });
    expect(running()).toBe(true);
  });

  it('REQ-RUN-09: dopo "Avanti" su un allenamento concluso, Indietro mette in pausa', async () => {
    await start();
    await backInSession();
    click('Termina allenamento');
    click('Sì, termina');
    await act(async () => {});
    await act(async () => {
      click('Fine');
      await vi.waitFor(() => expect(entry()).toBe('home'));
    });
    const forward = () =>
      act(
        () =>
          new Promise<void>((resolve) => {
            window.addEventListener('popstate', () => resolve(), { once: true });
            window.history.forward();
          }),
      );
    await forward();
    await forward();
    expect(entry()).toBe('prestart');
    click('Inizia');
    await act(async () => {});
    await backInSession();
    expect(heading()).toBe('In pausa');
    // Un solo "Fine" porta alla home, attraverso le due voci "prima della partenza".
    click('Termina allenamento');
    click('Sì, termina');
    await act(async () => {});
    await act(async () => {
      click('Fine');
      await vi.waitFor(() => expect(entry()).toBe('home'));
    });
    expect(heading()).toBe('Home Workout');
  });

  it('REQ-PRE-04 / D-051: con i segnali veri la voce dice il primo esercizio', async () => {
    const spoken: string[] = [];
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        constructor(readonly text: string) {}
      },
    );
    vi.stubGlobal('speechSynthesis', {
      getVoices: () => [],
      addEventListener: vi.fn(),
      cancel: vi.fn(),
      speak: (utterance: { text: string }) => spoken.push(utterance.text),
    });
    render(<App history={history} />);
    const workout = CATALOG.workouts[0]!;
    const first = CATALOG.exercises[workout.blocks[0]!.steps[0]!.exerciseId]!;
    click(new RegExp(`${workout.name}.*livello`));
    expect(spoken).toEqual([]);
    click('Inizia');
    expect(spoken).toEqual([first.spokenName]);
    await act(async () => {});
    vi.unstubAllGlobals();
  });

  const settingsRepo = () => createSettingsRepo(openDatabase());
  const theme = () => document.documentElement.dataset.theme;
  /** Aspetta la lettura o la scrittura delle impostazioni. */
  const settled = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

  const stubSpeech = () => {
    const speak = vi.fn();
    vi.stubGlobal('SpeechSynthesisUtterance', class {});
    vi.stubGlobal('speechSynthesis', {
      getVoices: () => [],
      addEventListener: vi.fn(),
      cancel: vi.fn(),
      speak,
    });
    return speak;
  };

  it('REQ-AUD-04: con la voce disattivata, Inizia non chiama speechSynthesis', async () => {
    await settingsRepo().update({ voice: false });
    const speak = stubSpeech();
    render(<App history={history} />);
    await settled();
    click(new RegExp(`${CATALOG.workouts[0]!.name}.*livello`));
    click('Inizia');
    await act(async () => {});
    expect(running()).toBe(true);
    expect(speak).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('REQ-SET-01 / REQ-AUD-04: la voce spenta nelle impostazioni vale subito', async () => {
    const speak = stubSpeech();
    render(<App history={history} />);
    click('Impostazioni');
    await settled();
    fireEvent.click(screen.getByRole('switch', { name: 'Voce' }));
    await settled();
    expect((await settingsRepo().get()).voice).toBe(false);
    await androidBack();
    click(new RegExp(`${CATALOG.workouts[0]!.name}.*livello`));
    click('Inizia');
    await act(async () => {});
    expect(speak).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("REQ-UI-01 / REQ-SET-01: applica il tema salvato all'avvio e quello scelto subito", async () => {
    await settingsRepo().update({ theme: 'light' });
    show();
    await settled();
    expect(theme()).toBe('light');
    click('Impostazioni');
    click('Scuro');
    expect(theme()).toBe('dark');
    await settled();
    cleanup();
    show();
    await settled();
    expect(theme()).toBe('dark');
  });

  it('REQ-SET-01: se la lettura o la scrittura fallisce, usa la scelta in memoria', async () => {
    const db = openDatabase();
    // Ogni database ha la sua classe: il metodo comune è sul prototipo di base.
    const table = Object.getPrototypeOf(Object.getPrototypeOf(db.settings)) as typeof db.settings;
    const read = vi.spyOn(table, 'toArray').mockRejectedValue(new Error('no'));
    const write = vi.spyOn(table, 'bulkPut').mockRejectedValue(new Error('no'));
    show();
    click('Impostazioni');
    await settled();
    const sound = () => screen.getByRole('switch', { name: 'Suoni' });
    expect(sound()).toHaveAttribute('aria-checked', String(DEFAULT_SETTINGS.sound));
    fireEvent.click(sound());
    await settled();
    expect(sound()).toHaveAttribute('aria-checked', 'false');
    expect(read).toHaveBeenCalled();
    expect(write).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('REQ-DATA-02: esporta, poi importa e rilegge le impostazioni; un file errato non cambia nulla', async () => {
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob) => `blob:${blobs.push(blob as Blob)}`);
    URL.revokeObjectURL = vi.fn();
    const anchor = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await settingsRepo().update({ theme: 'light', sound: false });
    show();
    click('Impostazioni');
    await settled();
    click('Esporta backup');
    await settled();
    const json = await blobs[0]!.text();
    expect(JSON.parse(json)).toMatchObject({ settings: { theme: 'light', sound: false } });

    click('Scuro');
    fireEvent.click(screen.getByRole('switch', { name: 'Suoni' }));
    await settled();
    const load = async (text: string) => {
      fireEvent.change(screen.getByLabelText('File di backup'), {
        target: { files: [new File([text], 'b.json')] },
      });
      click('Sì, importa');
      await settled();
    };
    await load('no');
    expect(screen.getByRole('alert')).toHaveTextContent('Il file non è un JSON valido.');
    expect(await settingsRepo().get()).toMatchObject({ theme: 'dark', sound: true });
    await load(json);
    expect(theme()).toBe('light');
    expect(screen.getByRole('switch', { name: 'Suoni' })).toHaveAttribute('aria-checked', 'false');
    anchor.mockRestore();
  });
});
