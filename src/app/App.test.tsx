import type { ReactElement } from 'react';
import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG, USEFUL_TIPS } from '../content';
import type { Catalog, Workout } from '../domain/model';
import type { Feedback } from '../feedback';
import {
  createHistoryRepo,
  createSettingsRepo,
  DEFAULT_SETTINGS,
  exportBackup,
  openDatabase,
  type HistoryEntry,
  type HistoryRepo,
} from '../storage';
import type { AppUpdate, UpdateState } from '../platform';
import { App } from './App';

let feedback: Feedback;
let history: HistoryRepo;
beforeEach(async () => {
  window.history.replaceState(null, '');
  // La figura della Home è provata in HomeScreen.test: qui nessun fotogramma.
  vi.stubGlobal('requestAnimationFrame', () => 1);
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
  await openDatabase().history.clear();
  await openDatabase().settings.clear();
  feedback = { unlock: vi.fn(() => Promise.resolve()), handle: vi.fn(), stop: vi.fn() };
  history = {
    add: vi.fn(() => Promise.resolve(1)),
    finish: vi.fn(() => Promise.resolve()),
    list: vi.fn(() => Promise.resolve([])),
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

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

/** La Home compare dopo la lettura delle impostazioni. */
const ready = () => waitFor(() => expect(document.querySelector('[aria-busy]')).toBeNull());
const levelWorkouts = () => [workout];
async function show(element?: ReactElement) {
  const view = render(
    element ?? (
      <App levelWorkouts={levelWorkouts} catalog={catalog} history={history} feedback={feedback} />
    ),
  );
  await ready();
  return view;
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
/** Apre le righe di giri e riposo (D-101). */
const openTiming = () => fireEvent.click(document.querySelector('.pre-rounds')!);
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
  /** La durata proposta per il workout di prova: la Home è aperta con "Inizia". */
  const openList = () => click('Tutti gli allenamenti');
  const openRow = (name: string | RegExp) => {
    openList();
    click(name);
  };

  it("REQ-HOME-01: all'apertura mostra subito la proposta, senza schermate intermedie", async () => {
    await show();
    expect(title()).toBe('Home Workout');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Core breve');
    expect(screen.getByRole('button', { name: 'Inizia' })).toBeEnabled();
  });

  it('REQ-HOME-01: senza dati mostra lo stato vuoto', async () => {
    await show(<App levelWorkouts={() => []} />);
    expect(title()).toBe('Home Workout');
    expect(screen.getByText(/Nessun allenamento disponibile/)).toBeInTheDocument();
  });

  it('REQ-PRE-01: "Vedi esercizi" apre i dettagli della proposta e Indietro torna alla home', async () => {
    await show();
    click('Vedi esercizi');
    expect(title()).toBe('Core breve');
    expect(screen.getByRole('button', { name: /Plank/ })).toHaveTextContent('30 s');
    await androidBack();
    expect(title()).toBe('Home Workout');
  });

  it('REQ-HOME-01 / REQ-PRE-01: elenco, dettagli, Indietro torna all’elenco e poi alla home', async () => {
    await show();
    openRow(/Core breve/);
    expect(title()).toBe('Core breve');
    await androidBack();
    expect(title()).toBe('Tutti gli allenamenti');
    await androidBack();
    expect(title()).toBe('Home Workout');
  });

  it.each(['Storico', 'Impostazioni'])(
    'REQ-HOME-06: %s si apre e il tasto Indietro di Android torna alla home',
    async (name) => {
      await show();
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

  it('REQ-HOME-02 / REQ-HOME-05: scelte, filtri e scorrimento restano dopo Indietro', async () => {
    await show();
    click('5 minuti in più');
    click(/cambia categoria/);
    await act(async () => {
      click('Cardio');
      await vi.waitFor(() => expect(window.history.state).toEqual({ screen: 'home' }));
    });
    click('5 minuti in meno');
    click('5 minuti in più');
    openList();
    click('Core');
    click('10–15 min');
    expect(screen.getByRole('button', { name: 'Core' })).toHaveAttribute('aria-pressed', 'true');
    click('Ogni durata');
    document.querySelector('main')!.scrollTop = 45;
    click(/Core breve/);
    await androidBack();
    expect(screen.getByRole('button', { name: 'Core' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.querySelector('main')!.scrollTop).toBe(45);
    await androidBack();
    expect(document.querySelector('.home-minutes')).toHaveTextContent('25');
    // Il filtro dell'elenco non cambia la categoria della proposta.
    expect(screen.getByRole('button', { name: /cambia categoria/ })).toHaveTextContent('il cardio');
  });

  it.each(['scelta', 'Indietro di Android'])(
    'REQ-HOME-06 / REQ-SUG-01: pannello della categoria, chiusura con %s',
    async (how) => {
      await show();
      const dialog = () => document.querySelector('dialog')!;
      click(/cambia categoria/);
      expect(dialog().open).toBe(true);
      expect(window.history.state).toEqual({ screen: 'home', sheet: true });
      await act(async () => {
        if (how === 'scelta') click('Core');
        else window.history.back();
        await vi.waitFor(() => expect(window.history.state).toEqual({ screen: 'home' }));
      });
      expect(dialog().open).toBe(false);
      expect(title()).toBe('Home Workout');
      expect(screen.getByRole('button', { name: /cambia categoria/ })).toHaveTextContent(
        how === 'scelta' ? 'il core' : 'allenarmi',
      );
    },
  );

  const heading = () => screen.queryByRole('heading', { level: 1 })?.textContent;
  const running = () => document.querySelector('main.run') !== null;
  const entry = () => (window.history.state as { screen: string }).screen;
  /** Indietro durante la sessione: la cronologia va indietro e poi torna avanti. */
  const backInSession = async (below = 'home') => {
    const seen: string[] = [];
    const record = (event: PopStateEvent) => seen.push((event.state as { screen: string }).screen);
    window.addEventListener('popstate', record);
    await act(async () => {
      window.history.back();
      await vi.waitFor(() => expect(seen).toEqual([below, 'session']));
    });
    window.removeEventListener('popstate', record);
  };
  /** Parte dalla Home, senza passare dai dettagli. */
  const start = async () => {
    await show();
    click('Inizia');
    await act(async () => {});
  };

  describe('REQ-SUG-01: la proposta e lo storico', () => {
    const second: Workout = { ...workout, id: 'altro', name: 'Altro core' };
    const both = () => [workout, second];
    const entry = (workoutId: string, startedAt = 1) => ({
      id: 1,
      workoutId,
      workoutName: workoutId,
      startedAt,
      durationMs: 60_000,
      completed: false,
      roundsCompleted: 0,
      exercisesCompleted: 0,
    });
    const app = () => (
      <App levelWorkouts={both} catalog={catalog} history={history} feedback={feedback} />
    );
    const proposed = () => screen.queryByRole('heading', { level: 2 })?.textContent;
    const busy = () => document.querySelector('[aria-busy]') !== null;
    const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    /** Lo storico risponde solo quando lo decide il test. */
    function hold() {
      let answer!: (ids: string[]) => void;
      history.list = vi.fn(
        () =>
          new Promise<HistoryEntry[]>((resolve) => {
            answer = (ids) => resolve(ids.map((id) => entry(id)));
          }),
      );
      return (ids: string[]) => act(async () => answer(ids));
    }
    afterEach(() => {
      vi.useRealTimers();
    });

    it('REQ-SUG-01: finché lo storico non è letto non c’è nessuna proposta', async () => {
      const answer = hold();
      render(app());
      await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
      expect(busy()).toBe(true);
      expect(proposed()).toBeUndefined();
      await answer(['core']);
      expect(busy()).toBe(false);
      expect(proposed()).toBe('Altro core');
      click('Vedi esercizi');
      expect(title()).toBe('Altro core');
    });

    it('REQ-SUG-01: storico illeggibile: vale vuoto, senza attendere i 2 secondi', async () => {
      history.list = vi.fn(() => Promise.reject(new Error('no')));
      // `ready` aspetta al massimo 1 secondo.
      await show(app());
      expect(proposed()).toBe('Core breve');
    });

    it('REQ-SUG-01: storico troppo lento: dopo 2 secondi vale vuoto e non cambia più', async () => {
      const answer = hold();
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      render(app());
      await advance(1999);
      expect(busy()).toBe(true);
      await advance(1);
      expect(proposed()).toBe('Core breve');
      vi.useRealTimers();
      await answer(['core']);
      expect(proposed()).toBe('Core breve');
      openList();
      await androidBack();
      expect(proposed()).toBe('Core breve');
    });

    it('REQ-SUG-01: dopo un allenamento, anche interrotto, la Home ne propone subito un altro', async () => {
      const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
      await show(app());
      expect(proposed()).toBe('Core breve');
      click('Inizia');
      await act(async () => {});
      // Un minuto: da qui l'allenamento entra nello storico (REQ-HIST-01).
      clock.mockReturnValue(61_000);
      await backInSession();
      click('Termina allenamento');
      click('Sì, termina');
      await act(async () => {});
      clock.mockRestore();
      expect(history.add).toHaveBeenCalledTimes(1);
      const reads = vi.mocked(history.list).mock.calls.length;
      await act(async () => {
        click('Fine');
        await vi.waitFor(() =>
          expect((window.history.state as { screen: string }).screen).toBe('home'),
        );
      });
      expect(busy()).toBe(false);
      expect(proposed()).toBe('Altro core');
      // La Home non rilegge lo storico: la voce nuova basta.
      expect(history.list).toHaveBeenCalledTimes(reads);
      expect(history.finish).toHaveBeenCalled();
    });

    it('REQ-SUG-01: la proposta resta la stessa tornando nella Home', async () => {
      history.list = vi.fn(() => Promise.resolve([entry('core')]));
      await show(app());
      for (const screenName of ['Storico', 'Tutti gli allenamenti', 'Vedi esercizi']) {
        click(screenName);
        await act(async () => {});
        await androidBack();
        expect(proposed()).toBe('Altro core');
      }
    });

    it.each([
      ['letto', 'Core breve'],
      ['illeggibile', 'Core breve'],
    ])('REQ-SUG-01: dopo un’importazione lo storico si rilegge (%s)', async (how, expected) => {
      const backup = await exportBackup(openDatabase(), 0);
      let calls = 0;
      history.list = vi.fn(() => {
        if (!calls++) return Promise.resolve([entry('core')]);
        return how === 'letto'
          ? Promise.resolve([entry('altro')])
          : Promise.reject(new Error('no'));
      });
      await show(app());
      expect(proposed()).toBe('Altro core');
      click('Impostazioni');
      fireEvent.change(screen.getByLabelText('File di backup'), {
        target: { files: [new File([backup], 'b.json')] },
      });
      await act(async () => click('Sì, importa'));
      await screen.findByText('Backup importato.');
      await androidBack();
      expect(proposed()).toBe(expected);
    });
  });

  it('REQ-RUN-09: Indietro mette in pausa e non chiude la sessione', async () => {
    const push = vi.spyOn(window.history, 'pushState');
    await start();
    expect(running()).toBe(true);
    expect(entry()).toBe('session');
    expect(push.mock.calls.map(([state]) => (state as { screen: string }).screen)).toEqual([
      'session',
    ]);

    await backInSession();
    expect(heading()).toBe('In pausa');
    // Ancora Indietro: resta in pausa, senza voci di cronologia aggiunte.
    await backInSession();
    expect(heading()).toBe('In pausa');
    expect(push).toHaveBeenCalledTimes(1);

    click('Riprendi');
    expect(running()).toBe(true);
    await backInSession();
    expect(heading()).toBe('In pausa');
    // Un avvio di pochi secondi non scrive nulla (REQ-HIST-01).
    expect(history.add).not.toHaveBeenCalled();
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
      expect(document.querySelector('.summary-state')).toHaveTextContent('Interrotto');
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

  it.each(['Fine', 'Indietro di Android'])(
    'REQ-HOME-01 / REQ-RUN-09: partenza dall’elenco, pausa e %s porta sempre alla home',
    async (exit) => {
      await show();
      openRow(/Core breve/);
      click('Inizia');
      await act(async () => {});
      await backInSession('prestart');
      expect(heading()).toBe('In pausa');
      click('Termina allenamento');
      click('Sì, termina');
      await act(async () => {});
      await act(async () => {
        if (exit === 'Fine') click('Fine');
        else window.history.back();
        await vi.waitFor(() => expect(entry()).toBe('home'));
      });
      expect(heading()).toBe('Home Workout');
    },
  );

  it('REQ-PRE-04: Inizia dalla Home avvia dentro il tocco', async () => {
    await show();
    // Senza `act`: conta solo ciò che React esegue durante l'evento stesso.
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
    screen.getByRole('button', { name: 'Inizia' }).click();
    expect(feedback.unlock).toHaveBeenCalledTimes(1);
  });

  it('REQ-HIST-01 / REQ-HOME-01: senza proprietà usa il catalogo e lo storico veri', async () => {
    await show(<App />);
    openList();
    expect(document.querySelectorAll('.all-row')).toHaveLength(13);
    click(/Corpo intero rapido/);
    expect(title()).toBe('Corpo intero rapido');
    // Oltre un minuto di tempo attivo: la voce nasce nello storico vero.
    let now = 1000;
    let frame: FrameRequestCallback | null = null;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frame = cb;
      return 1;
    });
    click('Inizia');
    await act(async () => {});
    now += 61_000;
    await act(async () => frame!(now));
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
    expect(entry()).toBe('prestart');
    click('Inizia');
    await act(async () => {});
    await backInSession('prestart');
    expect(heading()).toBe('In pausa');
    // Un solo "Fine" porta alla home, saltando la voce "prima della partenza".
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
    await show(<App history={history} />);
    const workout = CATALOG.workouts[0]!;
    const first = CATALOG.exercises[workout.blocks[0]!.steps[0]!.exerciseId]!;
    openRow(new RegExp(workout.name));
    expect(spoken).toEqual([]);
    click('Inizia');
    expect(spoken).toEqual([first.spokenName]);
    await act(async () => {});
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
    await show(<App history={history} />);
    await settled();
    openRow(new RegExp(CATALOG.workouts[0]!.name));
    click('Inizia');
    await act(async () => {});
    expect(running()).toBe(true);
    expect(speak).not.toHaveBeenCalled();
  });

  it('REQ-SET-01 / REQ-AUD-04: la voce spenta nelle impostazioni vale subito', async () => {
    const speak = stubSpeech();
    await show(<App history={history} />);
    click('Impostazioni');
    await settled();
    fireEvent.click(screen.getByRole('switch', { name: 'Voce' }));
    await settled();
    expect((await settingsRepo().get()).voice).toBe(false);
    await androidBack();
    openRow(new RegExp(CATALOG.workouts[0]!.name));
    click('Inizia');
    await act(async () => {});
    expect(speak).not.toHaveBeenCalled();
  });

  it("REQ-UI-01 / REQ-SET-01: applica il tema salvato all'avvio e quello scelto subito", async () => {
    await settingsRepo().update({ theme: 'light' });
    await show();
    await settled();
    expect(theme()).toBe('light');
    click('Impostazioni');
    click('Scuro');
    expect(theme()).toBe('dark');
    await settled();
    cleanup();
    await show();
    await settled();
    expect(theme()).toBe('dark');
  });

  it('REQ-SET-01: se la lettura o la scrittura fallisce, usa la scelta in memoria', async () => {
    const db = openDatabase();
    // Ogni database ha la sua classe: il metodo comune è sul prototipo di base.
    const table = Object.getPrototypeOf(Object.getPrototypeOf(db.settings)) as typeof db.settings;
    const read = vi.spyOn(table, 'toArray').mockRejectedValue(new Error('no'));
    const write = vi.spyOn(table, 'bulkPut').mockRejectedValue(new Error('no'));
    await show();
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
    await show();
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
    expect(await screen.findByRole('alert')).toHaveTextContent('Il file non è un JSON valido.');
    expect(await settingsRepo().get()).toMatchObject({ theme: 'dark', sound: true });
    await load(json);
    // L'importazione legge e scrive più volte: il tempo dipende dal computer.
    await waitFor(() => expect(theme()).toBe('light'));
    expect(screen.getByRole('switch', { name: 'Suoni' })).toHaveAttribute('aria-checked', 'false');
    anchor.mockRestore();
  });

  const stored = () => createSettingsRepo(openDatabase()).get();
  const real = async () => {
    await show(<App history={history} feedback={feedback} />);
  };
  const rowTimes = () => [...document.querySelectorAll('.all-row')].map((r) => r.textContent);
  const pickLevel = async (name: string) => {
    click(/^Livello:/);
    await act(async () => {
      fireEvent.click(
        [...document.querySelectorAll('dialog button')].find((b) =>
          b.textContent!.startsWith(name),
        )!,
      );
      await vi.waitFor(() => expect(window.history.state).not.toHaveProperty('sheet'));
    });
  };

  it('REQ-LEV-01: prima della lettura non propone nulla, poi il livello salvato', async () => {
    await settingsRepo().update({ level: 'avanzato' });
    render(<App history={history} />);
    expect(document.querySelector('[aria-busy]')).not.toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    await ready();
    expect(screen.getByRole('button', { name: 'Livello: Avanzato' })).toBeInTheDocument();
  });

  it('REQ-LEV-01 / REQ-HOME-04: il livello scelto dalla Home vale in elenco e dettagli, e resta', async () => {
    await real();
    openList();
    const before = rowTimes();
    await androidBack();
    await pickLevel('Intermedio');
    expect((await stored()).level).toBe('intermedio');
    openList();
    expect(rowTimes()).not.toEqual(before);
    expect(document.querySelector('.all-list')).not.toHaveTextContent(/intermedio/i);
    click(/Corpo intero rapido/);
    expect(screen.getByRole('button', { name: 'Livello: Intermedio' })).toBeInTheDocument();
    cleanup();
    await real();
    expect(screen.getByRole('button', { name: 'Livello: Intermedio' })).toBeInTheDocument();
  });

  it('REQ-LEV-01 / REQ-PRE-01: nei dettagli il livello cambia; Indietro chiude il pannello', async () => {
    await real();
    click('Vedi esercizi');
    openTiming();
    click('Giri: più');
    // Solo i giri: il riposo segue il livello.
    const summary = () => document.querySelector('.pre-rounds')!.textContent!.split(',')[0];
    const rounds = summary();
    click('Livello: Principiante');
    expect(window.history.state).toMatchObject({ screen: 'prestart', sheet: true });
    await androidBack();
    expect(document.querySelector('dialog')!.open).toBe(false);
    expect(window.history.state).not.toHaveProperty('sheet');
    expect(document.querySelector('main.prestart')).not.toBeNull();
    expect(document.querySelector('.pre-list')).not.toHaveTextContent('Squat del gambero');
    await pickLevel('Avanzato');
    // La riga dice il livello solo dove è diverso da quello scelto (D-101).
    expect(document.querySelector('.pre-list')).toHaveTextContent('Squat del gambero 8 volte');
    expect(document.querySelector('.pre-list')).toHaveTextContent('intermedio');
    expect(document.querySelector('.pre-list')).not.toHaveTextContent('avanzato');
    expect((await stored()).level).toBe('avanzato');
    expect(summary()).toBe(rounds);
  });

  it('REQ-SUG-01 / REQ-PRE-01: i giri adattati ai minuti restano al cambio di livello', async () => {
    await real();
    click('5 minuti in più');
    click('5 minuti in più');
    const name = document.querySelector('.l-empty .home-proposal h2')!.textContent!;
    click('Vedi esercizi');
    const summary = () => document.querySelector('.pre-rounds')!.textContent!.split(',')[0];
    const rounds = summary();
    await pickLevel('Avanzato');
    expect(summary()).toBe(rounds);
    // Sono quelli dei minuti, non quelli del workout nell'elenco.
    await androidBack();
    openList();
    click(new RegExp(`^ ?${name} `));
    expect(summary()).not.toBe(rounds);
  });

  it('REQ-LEV-02: la variante scelta nei dettagli si salva e cambia la proposta', async () => {
    await real();
    openRow(/Corpo intero rapido/);
    fireEvent.click(document.querySelector('.pre-head')!);
    click(/^Più difficile/);
    await act(async () => {
      await vi.waitFor(async () => expect((await stored()).chosen).toEqual(['squat-del-gambero']));
    });
    await androidBack();
    await androidBack();
    click('Vedi esercizi');
    expect(document.querySelector('.pre-list')).toHaveTextContent('Squat del gambero');
  });

  describe('consigli all’inizio dell’allenamento (REQ-TIP-02, REQ-TIP-03)', () => {
    let frame: () => void;
    let now: number;
    beforeEach(() => {
      now = 1000;
      vi.spyOn(performance, 'now').mockImplementation(() => now);
      vi.stubGlobal('requestAnimationFrame', (callback: () => void) => {
        frame = callback;
        return 1;
      });
    });
    afterEach(() => void vi.restoreAllMocks());

    const long = () => [{ ...workout, countdownSec: 10 }];
    const open = () =>
      show(<App levelWorkouts={long} catalog={catalog} history={history} feedback={feedback} />);
    const card = () => document.querySelector('.tip-card')?.textContent ?? null;
    /** Porta il conto iniziale a `ms` e disegna. */
    const advance = async (ms: number) => {
      now += ms;
      await act(async () => frame());
    };
    const finish = async () => {
      await backInSession();
      click('Termina allenamento');
      click('Sì, termina');
      await act(async () => {});
      await act(async () => {
        click('Fine');
        await vi.waitFor(() => expect(entry()).not.toBe('session'));
      });
    };
    const startAndRead = async () => {
      click('Inizia');
      await advance(2000);
      const text = card();
      await settled();
      return text;
    };

    it('dalla Home e da "Vedi esercizi" ogni partenza avanza di una frase e si salva', async () => {
      await open();
      await settled();
      expect(await startAndRead()).toContain(USEFUL_TIPS[0]!.text);
      expect((await settingsRepo().get()).tipStarts).toBe(1);
      await finish();
      click('Vedi esercizi');
      expect(await startAndRead()).toContain(USEFUL_TIPS[1]!.text);
      // La frase resta quella anche con il conto già salito.
      expect(card()).toContain(USEFUL_TIPS[1]!.text);
      expect((await settingsRepo().get()).tipStarts).toBe(2);
    });

    it('con i consigli spenti non c’è la cartolina e il conto non cambia', async () => {
      await settingsRepo().update({ tips: false, tipStarts: 4 });
      await open();
      await settled();
      expect(await startAndRead()).toBeNull();
      expect((await settingsRepo().get()).tipStarts).toBe(4);
      // Neppure il conto in memoria: riaccesi, si riparte da lì.
      await finish();
      click('Impostazioni');
      fireEvent.click(screen.getByRole('switch', { name: 'Consigli' }));
      await settled();
      await androidBack();
      // Il quinto allenamento: la quarta frase utile.
      expect(await startAndRead()).toContain(USEFUL_TIPS[3]!.text);
    });

    it('lo spegnimento dalle Impostazioni vale dalla partenza dopo', async () => {
      await open();
      click('Impostazioni');
      fireEvent.click(screen.getByRole('switch', { name: 'Consigli' }));
      await settled();
      await androidBack();
      expect(await startAndRead()).toBeNull();
      expect(await settingsRepo().get()).toMatchObject({ tips: false, tipStarts: 0 });
    });

    it('se la scrittura fallisce, l’allenamento continua con la sua cartolina', async () => {
      const db = openDatabase();
      const table = Object.getPrototypeOf(Object.getPrototypeOf(db.settings)) as typeof db.settings;
      const write = vi.spyOn(table, 'bulkPut').mockRejectedValue(new Error('no'));
      await open();
      await settled();
      expect(await startAndRead()).toContain(USEFUL_TIPS[0]!.text);
      expect(write).toHaveBeenCalled();
      expect(running()).toBe(true);
      await finish();
      // In memoria il conto è salito lo stesso.
      expect(await startAndRead()).toContain(USEFUL_TIPS[1]!.text);
    });

    /** La prima lettura resta in attesa fino a `answer`; l'app parte con i valori iniziali. */
    async function slow() {
      const db = openDatabase();
      const table = Object.getPrototypeOf(Object.getPrototypeOf(db.settings)) as typeof db.settings;
      const real = table.toArray as (this: unknown) => Promise<unknown[]>;
      let release!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      let calls = 0;
      vi.spyOn(table, 'toArray').mockImplementation(function (this: typeof table) {
        const rows = real.call(this);
        return (calls++ ? rows : gate.then(() => rows)) as ReturnType<typeof table.toArray>;
      });
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      render(<App levelWorkouts={long} catalog={catalog} history={history} feedback={feedback} />);
      await act(() => vi.advanceTimersByTimeAsync(2000));
      vi.useRealTimers();
      return async () => {
        await act(async () => release());
        await settled();
      };
    }

    it.each([false, true])(
      'partenza prima della lettura, consigli salvati %s: nessuna cartolina, si parte subito',
      async (tips) => {
        await settingsRepo().update({ tips, tipStarts: 4 });
        const answer = await slow();
        click('Inizia');
        expect(running()).toBe(true);
        await advance(2000);
        expect(card()).toBeNull();
        await settled();
        // La risposta durante l'allenamento non la fa comparire.
        await answer();
        expect(card()).toBeNull();
        expect((await settingsRepo().get()).tipStarts).toBe(tips ? 5 : 4);
      },
    );

    it('lettura in ritardo ma prima della partenza: la cartolina c’è', async () => {
      const answer = await slow();
      await answer();
      expect(await startAndRead()).toContain(USEFUL_TIPS[0]!.text);
    });

    it('dopo un’importazione le impostazioni sono note: la cartolina c’è', async () => {
      await settingsRepo().update({ tipStarts: 3 });
      const backup = await exportBackup(openDatabase(), 0);
      await slow();
      click('Impostazioni');
      fireEvent.change(screen.getByLabelText('File di backup'), {
        target: { files: [new File([backup], 'b.json')] },
      });
      await act(async () => click('Sì, importa'));
      await screen.findByText('Backup importato.');
      await androidBack();
      expect(await startAndRead()).toContain(USEFUL_TIPS[2]!.text);
    });
  });

  describe('lettura delle impostazioni lenta', () => {
    const SAVED = { level: 'avanzato', chosen: ['squat-con-salto', 'sconosciuto'] } as const;
    /**
     * La prima lettura (con `all`, ogni lettura) resta in attesa finché non si chiama `answer`;
     * le altre sono vere.
     */
    async function hold({ all = false } = {}) {
      await settingsRepo().update({ level: SAVED.level, chosen: [...SAVED.chosen] });
      const db = openDatabase();
      const table = Object.getPrototypeOf(Object.getPrototypeOf(db.settings)) as typeof db.settings;
      const real = table.toArray as (this: unknown) => Promise<unknown[]>;
      let release!: () => void;
      let refuse!: (error: Error) => void;
      const gate = new Promise<void>((resolve, reject) => {
        release = resolve;
        refuse = reject;
      });
      let calls = 0;
      const spy = vi.spyOn(table, 'toArray').mockImplementation(function (this: typeof table) {
        const rows = () => real.call(this);
        if (calls++ && !all) return rows() as ReturnType<typeof table.toArray>;
        // La risposta in ritardo ha i dati di quando è stata chiesta.
        const early = rows();
        return gate.then(() => early) as ReturnType<typeof table.toArray>;
      });
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      render(<App history={history} feedback={feedback} />);
      return {
        spy,
        answer: async () => {
          vi.useRealTimers();
          await act(async () => release());
          await settled();
        },
        fail: async () => {
          vi.useRealTimers();
          await act(async () => refuse(new Error('no')));
          await settled();
        },
      };
    }
    const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    const busy = () => document.querySelector('[aria-busy]') !== null;
    const levelButton = () => screen.getByRole('button', { name: /^Livello:/ }).ariaLabel;
    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    it('REQ-HOME-01 / REQ-LEV-01: mai risolta: dopo 2 secondi valori iniziali e Inizia', async () => {
      await hold();
      await wait(1999);
      expect(busy()).toBe(true);
      await wait(1);
      expect(busy()).toBe(false);
      expect(levelButton()).toBe('Livello: Principiante');
      expect(screen.getByRole('button', { name: 'Inizia' })).toBeEnabled();
    });

    it('REQ-LEV-01: lenta ma entro 2 secondi: solo il livello salvato', async () => {
      const read = await hold();
      await wait(1500);
      expect(busy()).toBe(true);
      await read.answer();
      expect(levelButton()).toBe('Livello: Avanzato');
    });

    it('REQ-LEV-01: in ritardo, senza cambi: si applicano i valori salvati', async () => {
      const read = await hold();
      await wait(2000);
      await read.answer();
      expect(levelButton()).toBe('Livello: Avanzato');
    });

    it('REQ-LEV-01 / REQ-SET-01: in ritardo, dopo un cambio: non si applica nulla', async () => {
      const read = await hold();
      await wait(2000);
      click('Impostazioni');
      fireEvent.click(screen.getByRole('switch', { name: 'Suoni' }));
      await read.answer();
      expect(screen.getByRole('button', { name: 'Principiante' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.getByRole('switch', { name: 'Suoni' })).toHaveAttribute(
        'aria-checked',
        'false',
      );
      expect(await settingsRepo().get()).toMatchObject({ ...SAVED, sound: false });
    });

    it('REQ-PRE-04: in ritardo, durante un allenamento: non si applica', async () => {
      const read = await hold();
      await wait(2000);
      click('Inizia');
      await read.answer();
      expect(running()).toBe(true);
      await backInSession();
      click('Termina allenamento');
      click('Sì, termina');
      await act(async () => {});
      await act(async () => {
        click('Fine');
        await vi.waitFor(() => expect(entry()).toBe('home'));
      });
      expect(levelButton()).toBe('Livello: Principiante');
    });

    it.each(['in ritardo', 'mai'])(
      'REQ-LEV-02: scelte fatte senza lettura, risposta %s: quelle salvate restano',
      async (when) => {
        const read = await hold();
        await wait(2000);
        openList();
        click(/Corpo intero rapido/);
        const rows = () => document.querySelectorAll('.pre-head');
        // Due scelte di seguito su scale diverse: ponte, poi plank.
        fireEvent.click(rows()[2]!);
        click(/^Più difficile/);
        fireEvent.click(rows()[4]!);
        click(/^Più difficile/);
        expect(rows()[4]).toHaveTextContent('Scelta personale');
        if (when === 'in ritardo') await read.answer();
        else vi.useRealTimers();
        await settled();
        expect((await settingsRepo().get()).chosen).toEqual([
          ...SAVED.chosen,
          'camminata-dei-talloni',
          'plank-tocco-spalle',
        ]);
      },
    );

    it('REQ-LEV-02: nella stessa scala vale la scelta nuova; le altre restano', async () => {
      const read = await hold();
      await wait(2000);
      openList();
      click(/Corpo intero rapido/);
      fireEvent.click(document.querySelector('.pre-head')!);
      click(/^Più difficile/);
      await read.answer();
      expect((await settingsRepo().get()).chosen).toEqual(['sconosciuto', 'squat-del-gambero']);
    });

    it('REQ-SET-01: se la lettura fallisce in ritardo, il cambio fatto resta', async () => {
      const read = await hold();
      await wait(2000);
      await pickLevel('Intermedio');
      await read.fail();
      expect(levelButton()).toBe('Livello: Intermedio');
    });

    it('REQ-LEV-02: senza lettura, annullare una scelta nuova la toglie anche dal salvato', async () => {
      await hold();
      await wait(2000);
      openList();
      click(/Corpo intero rapido/);
      fireEvent.click(document.querySelectorAll('.pre-head')[4]!);
      click(/^Più difficile/);
      vi.useRealTimers();
      await androidBack();
      await androidBack();
      click('Impostazioni');
      click('Annulla Plank con tocco spalle');
      await settled();
      expect((await settingsRepo().get()).chosen).toEqual(SAVED.chosen);
    });

    it('REQ-LEV-02: archivio fermo e poi sbloccato: le scritture seguono l’ordine dei cambi', async () => {
      const read = await hold({ all: true });
      await wait(2000);
      openList();
      click(/Corpo intero rapido/);
      fireEvent.click(document.querySelector('.pre-head')!);
      click(/^Più difficile/);
      vi.useRealTimers();
      await androidBack();
      await androidBack();
      click('Impostazioni');
      click('Annulla Squat del gambero');
      await read.answer();
      read.spy.mockRestore();
      // La scelta ha sostituito quella salvata della stessa scala, poi è stata annullata.
      expect((await settingsRepo().get()).chosen).toEqual(['sconosciuto']);
    });

    it('REQ-DATA-02: dopo un’importazione, la lettura in ritardo non si applica', async () => {
      const read = await hold();
      await wait(2000);
      vi.useRealTimers();
      click('Impostazioni');
      const backup = await exportBackup(openDatabase(), Date.now());
      const data = JSON.parse(backup) as { settings: { level: string } };
      data.settings.level = 'intermedio';
      fireEvent.change(screen.getByLabelText('File di backup'), {
        target: { files: [new File([JSON.stringify(data)], 'b.json')] },
      });
      click('Sì, importa');
      await waitFor(() => expect(document.body).toHaveTextContent('Backup importato.'));
      await read.answer();
      expect(screen.getByRole('button', { name: 'Intermedio' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    it('REQ-LEV-02: letti i valori salvati, la scelta si scrive senza rileggerli', async () => {
      const read = await hold();
      await read.answer();
      openList();
      click(/Corpo intero rapido/);
      fireEvent.click(document.querySelectorAll('.pre-head')[2]!);
      read.spy.mockRejectedValueOnce(new Error('no'));
      click(/^Più difficile/);
      await settled();
      expect((await settingsRepo().get()).chosen).toContain('ponte-su-una-gamba');
    });

    it('REQ-LEV-02: se la rilettura fallisce, le scelte salvate non si toccano', async () => {
      const read = await hold();
      await wait(2000);
      openList();
      click(/Corpo intero rapido/);
      fireEvent.click(document.querySelector('.pre-head')!);
      read.spy.mockRejectedValueOnce(new Error('no'));
      click(/^Più difficile/);
      vi.useRealTimers();
      await settled();
      expect((await settingsRepo().get()).chosen).toEqual(SAVED.chosen);
    });
  });
});

describe('D-096: riposi e livello nei dettagli, con "Circuito classico"', () => {
  const REST = 'Riposo tra giri, secondi';
  const restShown = () =>
    screen.getByRole('group', { name: REST }).querySelector('output')!.textContent;
  const roundsShown = () =>
    screen.getByRole('group', { name: 'Giri' }).querySelector('output')!.textContent;
  const duration = () => screen.getByTestId('duration').textContent;
  const openDetails = async (level: 'principiante' | 'avanzato' = 'principiante') => {
    await createSettingsRepo(openDatabase()).update({ level });
    await show(<App history={history} feedback={feedback} />);
    click('Tutti gli allenamenti');
    click(/Circuito classico/);
    openTiming();
  };
  const setLevel = (from: string, to: string) => {
    click(`Livello: ${from}`);
    click(new RegExp(`^${to}`));
  };

  it('P → A senza modifiche: riposo e durata del nuovo livello, e ritorno', async () => {
    await openDetails();
    expect([restShown(), duration()]).toEqual(['45', '12:35']);
    setLevel('Principiante', 'Avanzato');
    await waitFor(() => expect([restShown(), duration()]).toEqual(['30', '17:47']));
    setLevel('Avanzato', 'Principiante');
    await waitFor(() => expect([restShown(), duration()]).toEqual(['45', '12:35']));
  });

  it('A → P senza modifiche: riposo del nuovo livello', async () => {
    await openDetails('avanzato');
    expect(restShown()).toBe('30');
    setLevel('Avanzato', 'Principiante');
    await waitFor(() => expect([restShown(), duration()]).toEqual(['45', '12:35']));
  });

  it('dopo aver cambiato solo i giri: restano i giri, il riposo segue il livello', async () => {
    await openDetails();
    click('Giri: più');
    setLevel('Principiante', 'Avanzato');
    await waitFor(() => expect([roundsShown(), restShown()]).toEqual(['6', '30']));
  });

  it('dopo aver cambiato solo il riposo: resta', async () => {
    await openDetails();
    click(`${REST}: più`);
    setLevel('Principiante', 'Avanzato');
    await waitFor(() =>
      expect(screen.getAllByText('20 volte', { exact: false })).not.toHaveLength(0),
    );
    expect(restShown()).toBe('50');
  });

  it('cambiato solo il riposo tra esercizi: resta, quello tra giri segue il livello', async () => {
    const STEPS = 'Riposo tra esercizi, secondi';
    await openDetails();
    click(`${STEPS}: più`);
    setLevel('Principiante', 'Avanzato');
    await waitFor(() => expect(restShown()).toBe('30'));
    expect(screen.getByRole('group', { name: STEPS }).querySelector('output')).toHaveTextContent(
      '5',
    );
  });

  it('riposo riportato al valore iniziale: segue di nuovo il livello', async () => {
    await openDetails();
    click(`${REST}: più`);
    click(`${REST}: meno`);
    setLevel('Principiante', 'Avanzato');
    await waitFor(() => expect(restShown()).toBe('30'));
  });

  it('dalla proposta "Ho X minuti": restano i giri adattati, il riposo segue il livello', async () => {
    await show(<App history={history} feedback={feedback} />);
    click('5 minuti in meno');
    click('5 minuti in meno');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Circuito classico');
    click('Vedi esercizi');
    openTiming();
    expect([roundsShown(), restShown()]).toEqual(['4', '45']);
    setLevel('Principiante', 'Avanzato');
    await waitFor(() => expect([roundsShown(), restShown()]).toEqual(['4', '30']));
  });
});

describe('versione nuova (T-933)', () => {
  /** Il modulo vero è provato in `platform/appUpdate.test.ts`. */
  function fakeUpdate() {
    let state: UpdateState = 'none';
    const listeners = new Set<() => void>();
    return {
      getState: () => state,
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
      apply: vi.fn(),
      cancel: vi.fn(),
      check: vi.fn(),
      arrive: () =>
        act(() => {
          state = 'ready';
          for (const listener of listeners) listener();
        }),
    } satisfies AppUpdate & { arrive: () => void };
  }
  const app = (update: AppUpdate) => (
    <App
      levelWorkouts={levelWorkouts}
      catalog={catalog}
      history={history}
      feedback={feedback}
      update={update}
    />
  );
  const action = () => screen.queryByRole('button', { name: 'Aggiorna' });
  const foreground = (state: DocumentVisibilityState = 'visible') => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
    fireEvent(document, new Event('visibilitychange'));
    vi.restoreAllMocks();
  };

  it('la Home propone "Aggiorna" e il tocco lo chiede', async () => {
    const update = fakeUpdate();
    await show(app(update));
    expect(action()).toBeNull();
    update.arrive();
    click('Aggiorna');
    expect(update.apply).toHaveBeenCalledTimes(1);
    expect(update.cancel).not.toHaveBeenCalled();
  });

  it('mai fuori dalla Home: né durante l’allenamento né in pausa né prima', async () => {
    const update = fakeUpdate();
    await show(app(update));
    click('Tutti gli allenamenti');
    update.arrive();
    expect(action()).toBeNull();
    click(/Core breve/);
    expect(screen.getByRole('button', { name: 'Inizia' })).toBeInTheDocument();
    expect(action()).toBeNull();
    click('Inizia');
    expect(document.querySelector('main.run')).not.toBeNull();
    expect(action()).toBeNull();
    click('Pausa');
    expect(action()).toBeNull();
    expect(update.apply).not.toHaveBeenCalled();
  });

  it('lasciando la Home il tocco non vale più; al ritorno la riga c’è', async () => {
    const update = fakeUpdate();
    await show(app(update));
    update.arrive();
    click('Aggiorna');
    click('Storico');
    expect(update.cancel).toHaveBeenCalledTimes(1);
    await androidBack();
    expect(action()).not.toBeNull();
    expect(update.cancel).toHaveBeenCalledTimes(1);
  });

  it('cerca quando torna in primo piano, solo nella Home', async () => {
    const update = fakeUpdate();
    const view = await show(app(update));
    expect(update.check).not.toHaveBeenCalled();
    foreground('hidden');
    expect(update.check).not.toHaveBeenCalled();
    foreground();
    expect(update.check).toHaveBeenCalledTimes(1);
    click('Storico');
    foreground();
    expect(update.check).toHaveBeenCalledTimes(1);
    await androidBack();
    foreground();
    expect(update.check).toHaveBeenCalledTimes(2);
    view.unmount();
    foreground();
    expect(update.check).toHaveBeenCalledTimes(2);
  });
});
