import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { cloneElement, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FUNNY_TIPS, USEFUL_TIPS } from '../../../content';
import type { Workout } from '../../../domain/model/types';
import type { Feedback } from '../../../feedback';
import type { CoachSession } from '../Coach/types';
import { defaultRunnerDeps, type RunnerDeps } from '../../../runner';
import { createHistoryRepo, openDatabase, type HistoryRepo } from '../../../storage';
import { exerciseOf, fixtures } from '../Run/fixtures';
import { ResumeScreen } from '../Run';
import { WorkoutSession } from './WorkoutSession';

const fake = vi.hoisted(() => ({
  now: 0,
  frame: null as (() => void) | null,
  watchers: new Set<(hidden: boolean) => void>(),
}));

/** La pagina va in background o torna: lo sentono il runner e il conto dopo "Riprendi". */
const visibility = (hidden: boolean) => [...fake.watchers].forEach((cb) => cb(hidden));

vi.mock('../../../runner', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../runner')>();
  return {
    ...actual,
    defaultRunnerDeps: vi.fn((feedback: Feedback): RunnerDeps => ({
      clock: { now: () => fake.now },
      feedback,
      wakeLock: {
        acquire: () => Promise.resolve(),
        release: () => Promise.resolve(),
        active: false,
      },
      fullscreen: { enter: () => Promise.resolve(), exit: () => Promise.resolve() },
      onVisibilityChange: (cb) => {
        fake.watchers.add(cb);
        return () => void fake.watchers.delete(cb);
      },
      requestFrame: (cb) => {
        fake.frame = cb;
        return 1;
      },
      cancelFrame: () => {
        fake.frame = null;
      },
    })),
  };
});

beforeEach(() => {
  fake.now = 1000;
  fake.frame = null;
  fake.watchers.clear();
  vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.mocked(defaultRunnerDeps).mockClear();
});

/** Countdown 3 s, due giri da un esercizio a tempo di 20 s con riposo di 30 s. */
const workout: Workout = {
  id: 'w1',
  name: 'Mattina',
  description: 'd',
  categories: ['core'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: 3,
  transitionSec: 5,
  blocks: [
    {
      rounds: 2,
      steps: [{ kind: 'time', exerciseId: 'squat', seconds: 20 }],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 30,
    },
  ],
};

const newEntry = {
  workoutId: 'w1',
  workoutName: 'Mattina',
  startedAt: 1_700_000_000_000,
  durationMs: 0,
  completed: false,
  roundsCompleted: 0,
  exercisesCompleted: 0,
};

function fakeHistory() {
  return {
    add: vi.fn<HistoryRepo['add']>(() => Promise.resolve(7)),
    finish: vi.fn<HistoryRepo['finish']>(() => Promise.resolve()),
    list: vi.fn<HistoryRepo['list']>(() => Promise.resolve([])),
  };
}

const flush = () => act(async () => {});

/** Valori salvati, in ordine: quelli con cui nasce la voce e poi ogni `finish`. */
const writes = (history: ReturnType<typeof fakeHistory>) => [
  ...history.add.mock.calls.map(([{ durationMs, completed, ...rest }]) => ({
    durationMs,
    completed,
    exercisesCompleted: rest.exercisesCompleted,
    roundsCompleted: rest.roundsCompleted,
  })),
  ...history.finish.mock.calls.map(([id, result]) => {
    expect(id).toBe(7);
    return result;
  }),
];

async function mount({ history = fakeHistory(), autoStart = true, strict = false } = {}) {
  const feedback: Feedback = {
    unlock: vi.fn(() => Promise.resolve()),
    handle: vi.fn(),
    stop: vi.fn(),
  };
  const onExit = vi.fn();
  const element = (
    <WorkoutSession
      workout={{ ...workout }}
      exerciseOf={exerciseOf}
      history={history}
      feedback={feedback}
      onExit={onExit}
      autoStart={autoStart}
    />
  );
  const view = render(strict ? <StrictMode>{element}</StrictMode> : element);
  await flush();
  return { ...view, history, feedback, onExit, element };
}

/** Porta l'orologio avanti di `ms` e disegna un frame. */
async function advance(ms: number) {
  fake.now += ms;
  await act(async () => fake.frame?.());
}

async function press(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
  await flush();
}

/** "Riprendi" e, durante un esercizio, i 3 secondi del conto (D-101). */
async function resume() {
  await press('Riprendi');
  if (!document.querySelector('.run-resume')) return;
  await advance(3000);
}

const text = (selector: string) => document.querySelector(selector)?.textContent ?? null;
const paused = () => document.querySelector('.pause') !== null;
const count = () => text('.run-count');
/** "durata esercizi giri" come a schermo. */
const results = () => {
  const [rounds, exercises] = text('.summary-counts')!.match(/\d+/g)!;
  return `${document.querySelector('.summary-time')!.lastChild!.textContent} ${exercises} ${rounds}`;
};
const outcome = () => text('.summary-state');

/** Istante d'inizio di ogni fase e numero mostrato all'inizio di ogni fase. */
const PHASES = {
  countdown: { at: 0, start: '3', duration: 3000, name: 'Preparati' },
  esercizio: { at: 3000, start: '20', duration: 20_000, name: 'Squat' },
  riposo: { at: 23_000, start: '25', duration: 25_000, name: 'Riposo' },
  transizione: { at: 48_000, start: '5', duration: 5000, name: 'Squat' },
} as const;

describe('WorkoutSession: pausa (REQ-RUN-09)', () => {
  const phases = Object.keys(PHASES) as (keyof typeof PHASES)[];

  /** Porta la sessione a 2 s dentro la fase e mette in pausa. */
  async function pauseIn(phase: keyof typeof PHASES) {
    const session = await mount();
    await advance(PHASES[phase].at + 2000);
    // Nel conto iniziale la pausa arriva dal background (REQ-RUN-14).
    if (phase === 'countdown') await act(async () => visibility(true));
    else await press('Pausa');
    expect(paused()).toBe(true);
    return session;
  }

  const remaining = (ms: number) => String(ms / 1000);

  it.each(phases)('REQ-RUN-09: %s, Riprendi continua dallo stesso tempo', async (phase) => {
    await pauseIn(phase);
    fake.now += 60_000;
    await resume();
    expect(paused()).toBe(false);
    expect(text('.run-name')).toBe(PHASES[phase].name);
    expect(count()).toBe(remaining(PHASES[phase].duration - 2000));
  });

  it.each(phases)('REQ-RUN-09: %s, Ricomincia resta in pausa e riparte da capo', async (phase) => {
    await pauseIn(phase);
    await press('Ricomincia esercizio');
    expect(paused()).toBe(true);
    await resume();
    expect(text('.run-name')).toBe(PHASES[phase].name);
    expect(count()).toBe(PHASES[phase].start);
  });

  it.each([
    ['countdown', PHASES.esercizio],
    ['esercizio', PHASES.riposo],
    ['riposo', PHASES.transizione],
    ['transizione', PHASES.esercizio],
  ] as const)('REQ-RUN-09: %s, Salta va al segmento dopo, in pausa', async (phase, next) => {
    await pauseIn(phase);
    await press('Salta esercizio');
    expect(paused()).toBe(true);
    await resume();
    expect(text('.run-name')).toBe(next.name);
    expect(count()).toBe(next.start);
  });

  it.each(phases)('REQ-RUN-09: %s, Termina e Annulla non cambiano lo stato', async (phase) => {
    const { history } = await pauseIn(phase);
    const before = text('.pause-meta');
    const written = history.finish.mock.calls.length;
    await press('Termina allenamento');
    await press('Annulla');
    expect(text('.pause-meta')).toBe(before);
    expect(history.finish).toHaveBeenCalledTimes(written);
    await resume();
    expect(count()).toBe(remaining(PHASES[phase].duration - 2000));
  });

  it.each([
    ['countdown', false, '00:02 0 0'],
    ['esercizio', false, '00:05 0 0'],
    ['riposo', false, '00:25 1 1'],
    ['transizione', false, '00:50 1 1'],
  ] as const)(
    'REQ-RUN-09 / REQ-HIST-01 / REQ-RUN-15: %s, "Sì, termina" chiude e salva il riepilogo',
    async (phase, completed, shown) => {
      const { history } = await pauseIn(phase);
      const written = history.finish.mock.calls.length;
      await press('Termina allenamento');
      await press('Sì, termina');
      expect(outcome()).toBe('Interrotto');
      expect(results()).toBe(shown);
      const [, exercises, rounds] = shown.split(' ');
      // Sotto il minuto e senza esercizi non resta traccia.
      if (exercises === '0') {
        expect(history.add).not.toHaveBeenCalled();
        expect(history.finish).not.toHaveBeenCalled();
        return;
      }
      expect(history.finish).toHaveBeenCalledTimes(written + 1);
      expect(history.finish).toHaveBeenLastCalledWith(7, {
        durationMs: PHASES[phase].at + 2000,
        completed,
        exercisesCompleted: Number(exercises),
        roundsCompleted: Number(rounds),
      });
    },
  );
});

describe('WorkoutSession: avvio, fine e storico', () => {
  it('REQ-HIST-01: autoStart avvia; al primo esercizio nasce una sola voce, con l’ora di partenza', async () => {
    const { history, feedback } = await mount();
    expect(count()).toBe('3');
    expect(feedback.unlock).toHaveBeenCalledTimes(1);
    // La voce nasce dopo: la data resta quella della partenza.
    vi.mocked(Date.now).mockReturnValue(1_700_000_099_000);
    await advance(4000);
    await press('Pausa');
    await resume();
    expect(history.add).not.toHaveBeenCalled();
    await advance(19_000);
    await press('Pausa');
    await resume();
    expect(history.add.mock.calls).toEqual([
      [{ ...newEntry, durationMs: 23_000, exercisesCompleted: 1, roundsCompleted: 1 }],
    ]);
    expect(writes(history).map((r) => r.completed)).not.toContain(true);
  });

  it('REQ-HIST-01: senza autoStart non parte e non scrive', async () => {
    const { history, feedback } = await mount({ autoStart: false });
    expect(feedback.unlock).not.toHaveBeenCalled();
    expect(fake.frame).toBeNull();
    expect(history.add).not.toHaveBeenCalled();
  });

  it('REQ-HIST-01: in StrictMode il workout avanza e la voce è una sola', async () => {
    const { history } = await mount({ strict: true });
    await advance(4000);
    expect(count()).toBe('19');
    await advance(200_000);
    expect(history.add).toHaveBeenCalledTimes(1);
    expect(writes(history).filter((r) => r.completed)).toHaveLength(1);
  });

  it('REQ-RUN-15 / REQ-HIST-01: a fine naturale salva gli stessi valori mostrati', async () => {
    const { history, onExit, rerender, element } = await mount();
    await advance(200_000);
    // Un nuovo oggetto `history` rilancia l'effetto: la voce si chiude comunque una volta.
    rerender(cloneElement(element, { history: { ...history } }));
    await flush();
    expect(outcome()).toBe('Completato');
    expect(results()).toBe('01:13 2 2');
    expect(writes(history)).toEqual([
      { durationMs: 73_000, completed: true, exercisesCompleted: 2, roundsCompleted: 2 },
    ]);
    expect(onExit).not.toHaveBeenCalled();
    await press('Fine');
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('REQ-RUN-15 / REQ-HIST-01 / D-061: un esercizio saltato non conta, il suo giro sì', async () => {
    const { history } = await mount();
    await advance(4000);
    await press('Salta esercizio');
    await advance(200_000);
    expect(results()).toBe('00:54 1 2');
    expect(writes(history).filter((r) => r.completed)).toHaveLength(1);
    expect(writes(history).at(-1)).toEqual({
      durationMs: 54_000,
      completed: true,
      exercisesCompleted: 1,
      roundsCompleted: 2,
    });
  });

  it('REQ-RUN-15 / REQ-HIST-01 / D-061: Salta poi Termina non conta l’esercizio saltato', async () => {
    const { history } = await mount();
    await advance(4000);
    await press('Salta esercizio');
    await advance(32_000); // 2 s dentro il secondo esercizio
    // Oltre il minuto senza completare esercizi: "Ricomincia" tiene il tempo già fatto.
    for (const ms of [19_000, 7000]) {
      await press('Pausa');
      await press('Ricomincia esercizio');
      await resume();
      await advance(ms);
    }
    await press('Pausa');
    await press('Termina allenamento');
    await press('Sì, termina');
    expect(outcome()).toBe('Interrotto');
    expect(results()).toBe('01:02 0 1');
    expect(writes(history).at(-1)).toEqual({
      durationMs: 62_000,
      completed: false,
      exercisesCompleted: 0,
      roundsCompleted: 1,
    });
  });

  it('REQ-RUN-03: in un esercizio a ripetizioni il tocco chiude l’esercizio', async () => {
    const history = fakeHistory();
    render(
      <WorkoutSession
        workout={{
          ...workout,
          countdownSec: 0,
          blocks: [
            {
              rounds: 1,
              steps: [{ kind: 'reps', exerciseId: 'flessioni', reps: 10 }],
              restBetweenStepsSec: 0,
              restBetweenRoundsSec: 0,
            },
          ],
        }}
        exerciseOf={exerciseOf}
        history={history}
        feedback={{ unlock: () => Promise.resolve(), handle: vi.fn(), stop: vi.fn() }}
        onExit={vi.fn()}
        autoStart
      />,
    );
    await flush();
    fireEvent.click(document.querySelector('.run-count')!);
    await flush();
    expect(outcome()).toBe('Completato');
    // La fine completa crea la voce anche sotto il minuto (REQ-HIST-01).
    expect(history.add).toHaveBeenCalledTimes(1);
    expect(history.add.mock.calls[0]![0]).toMatchObject({ completed: true, durationMs: 0 });
  });

  it('REQ-RUN-08 / REQ-RUN-09: "Salta" della schermata di corsa salta senza pausa', async () => {
    await mount();
    await advance(4000);
    await press('Salta esercizio');
    expect(paused()).toBe(false);
    expect(text('.run-name')).toBe('Riposo');
    expect(count()).toBe('25');
  });

  it('REQ-RUN-09: le dipendenze del runner nascono una volta per sessione', async () => {
    const { rerender, element } = await mount();
    await advance(4000);
    rerender(element);
    expect(defaultRunnerDeps).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['add rifiutata', { add: () => Promise.reject(new Error('quota')) }],
    [
      'add lancia',
      {
        add: (): Promise<number> => {
          throw new Error('chiuso');
        },
      },
    ],
    ['finish rifiutata', { finish: () => Promise.reject(new Error('quota')) }],
  ] as [string, Partial<HistoryRepo>][])(
    'REQ-HIST-01: storico con %s, l’allenamento arriva al riepilogo',
    async (_, { add, finish }) => {
      const history = fakeHistory();
      if (add) history.add.mockImplementation(add);
      if (finish) history.finish.mockImplementation(finish);
      await mount({ history });
      await advance(23_000);
      await advance(200_000);
      expect(outcome()).toBe('Completato');
      // Dopo un salvataggio fallito seguono gli altri; senza voce non si scrive nulla.
      if (add) expect(history.finish).not.toHaveBeenCalled();
      else expect(history.finish).toHaveBeenCalledTimes(1);
    },
  );

  it.each([[true], [false]])(
    'REQ-RUN-16: movimento ridotto %s dalla preferenza del sistema',
    async (matches) => {
      const matchMedia = vi.fn(() => ({ matches }));
      vi.stubGlobal('matchMedia', matchMedia);
      await mount();
      await advance(3000);
      const first = document.querySelector('.run-figure svg')!.innerHTML;
      await advance(1300);
      const second = document.querySelector('.run-figure svg')!.innerHTML;
      expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
      expect(first === second).toBe(matches);
    },
  );

  it('REQ-RUN-09: il tasto Indietro mette in pausa finché l’allenamento non è finito', async () => {
    const backRef: { current: (() => boolean) | null } = { current: null };
    const { element, unmount } = await mount({ autoStart: false });
    unmount();
    const view = render(cloneElement(element, { autoStart: true, backRef }));
    await flush();
    const back = async () => {
      let stays: boolean | undefined;
      await act(async () => {
        stays = backRef.current!();
      });
      return stays;
    };

    // Già nel 3-2-1.
    expect(await back()).toBe(true);
    expect(text('h1')).toBe('In pausa');
    expect(await back()).toBe(true);
    expect(text('h1')).toBe('In pausa');

    await press('Termina allenamento');
    await press('Sì, termina');
    expect(await back()).toBe(false);
    view.unmount();
    expect(backRef.current).toBeNull();
  });
});

describe('WorkoutSession: salvataggi parziali (REQ-HIST-01)', () => {
  const partial = (durationMs: number, exercisesCompleted = 0, roundsCompleted = 0) => ({
    durationMs,
    completed: false,
    exercisesCompleted,
    roundsCompleted,
  });

  it('REQ-HIST-01: molti fotogrammi nello stesso passo, una scrittura ogni 5 s', async () => {
    const { history } = await mount();
    await advance(23_000); // primo esercizio completato: nasce la voce
    expect(writes(history)).toEqual([partial(23_000, 1, 1)]);
    for (let i = 0; i < 19; i++) await advance(100); // 24,9 s
    await advance(99); // 24,999 s
    expect(writes(history)).toEqual([partial(23_000, 1, 1)]);
    await advance(1); // 25 s
    expect(writes(history)).toEqual([partial(23_000, 1, 1), partial(25_000, 1, 1)]);
    for (let i = 0; i < 100; i++) await advance(100); // fino a 35 s
    expect(writes(history)).toEqual(
      [23_000, 25_000, 30_000, 35_000].map((ms) => partial(ms, 1, 1)),
    );
  });

  it('REQ-HIST-01: la voce appena creata non si riscrive', async () => {
    const { history } = await mount();
    await advance(23_000);
    await advance(100);
    expect(history.add).toHaveBeenCalledTimes(1);
    expect(history.finish).not.toHaveBeenCalled();
  });

  it('REQ-HIST-01: salva a ogni cambio di passo, con i valori del riepilogo', async () => {
    const { history } = await mount();
    await advance(3000);
    await advance(20_000); // fine del primo esercizio
    expect(writes(history)).toEqual([partial(23_000, 1, 1)]);
    await advance(25_000); // fine del riposo
    expect(writes(history).at(-1)).toEqual(partial(48_000, 1, 1));
    expect(writes(history)).toHaveLength(2);
  });

  it.each([
    ['Pausa', () => press('Pausa')],
    ['background', () => act(async () => visibility(true))],
  ])('REQ-HIST-01: salva a ogni pausa (%s); in pausa il tempo non scrive', async (_, pause) => {
    const { history } = await mount();
    await advance(23_000);
    await advance(1200);
    fake.now += 500; // il tempo passato prima della pausa, senza fotogrammi
    await pause();
    expect(writes(history)).toEqual([partial(23_000, 1, 1), partial(24_700, 1, 1)]);
    fake.now += 60_000;
    await press('Ricomincia esercizio');
    expect(writes(history)).toHaveLength(2);
    await press('Salta esercizio'); // cambio di passo in pausa
    expect(writes(history).at(-1)).toEqual(partial(24_700, 1, 1));
    expect(writes(history)).toHaveLength(3);
  });

  it('REQ-HIST-01: il salvataggio finale è l’ultimo, anche se un parziale è lento', async () => {
    const history = fakeHistory();
    let release = () => {};
    history.finish.mockImplementationOnce(
      () => new Promise<void>((resolve) => (release = resolve)),
    );
    await mount({ history });
    await advance(23_000);
    await advance(2000);
    await advance(200_000);
    expect(outcome()).toBe('Completato');
    // Finché il parziale non è scritto, il finale aspetta: non può essere sovrascritto.
    expect(history.finish).toHaveBeenCalledTimes(1);
    release();
    await flush();
    expect(writes(history).map((r) => r.completed)).toEqual([false, false, true]);
    expect(writes(history).at(-1)!.durationMs).toBe(73_000);
  });

  it.each([
    ['rifiuta', () => Promise.reject(new Error('quota'))],
    [
      'lancia',
      (): Promise<void> => {
        throw new Error('chiuso');
      },
    ],
  ])('REQ-HIST-01: se una scrittura %s, le seguenti avvengono', async (_, fail) => {
    const history = fakeHistory();
    history.finish.mockImplementationOnce(fail);
    await mount({ history });
    await advance(23_000);
    await advance(2000);
    await advance(5000);
    expect(count()).toBe('18');
    expect(writes(history)).toEqual([23_000, 25_000, 30_000].map((ms) => partial(ms, 1, 1)));
  });
});

describe('WorkoutSession con lo storico vero (REQ-HIST-01)', () => {
  it('REQ-HIST-01: smontata a metà, resta una voce interrotta con la durata raggiunta', async () => {
    const db = openDatabase('session-closed');
    const repo = createHistoryRepo(db);
    const { unmount } = await mount({ history: repo as ReturnType<typeof fakeHistory> });
    await advance(23_000);
    await advance(9000);
    unmount();
    await vi.waitFor(async () =>
      expect(await repo.list()).toEqual([
        { ...newEntry, id: 1, durationMs: 32_000, exercisesCompleted: 1, roundsCompleted: 1 },
      ]),
    );
    await db.delete();
  });

  it('REQ-HIST-01: chiusa prima di un minuto e senza esercizi, non resta nulla', async () => {
    const db = openDatabase('session-short');
    const repo = createHistoryRepo(db);
    const { unmount } = await mount({ history: repo as ReturnType<typeof fakeHistory> });
    await advance(3000);
    await advance(15_000);
    unmount();
    await flush();
    expect(await repo.list()).toEqual([]);
    await db.delete();
  });

  it('REQ-HIST-01: finish con valori invariati non dà errore (T-601-r1 nota 1)', async () => {
    const db = openDatabase('session-unchanged');
    const repo = createHistoryRepo(db);
    const id = await repo.add(newEntry);
    const unchanged = {
      durationMs: 0,
      completed: false,
      roundsCompleted: 0,
      exercisesCompleted: 0,
    };
    await expect(repo.finish(id, unchanged)).resolves.toBeUndefined();
    await expect(repo.finish(id, unchanged)).resolves.toBeUndefined();
    expect(await repo.list()).toEqual([{ ...newEntry, id }]);
    await db.delete();
  });
});

describe('WorkoutSession: quando nasce la voce (REQ-HIST-01)', () => {
  /** Un solo esercizio lungo: nessun esercizio è completato prima del minuto. */
  const long: Workout = {
    ...workout,
    blocks: [
      { ...workout.blocks[0]!, steps: [{ kind: 'time', exerciseId: 'squat', seconds: 120 }] },
    ],
  };

  async function startLong() {
    const history = fakeHistory();
    const onStarted = vi.fn();
    render(
      <WorkoutSession
        workout={long}
        exerciseOf={exerciseOf}
        history={history}
        feedback={{ unlock: () => Promise.resolve(), handle: vi.fn(), stop: vi.fn() }}
        onExit={vi.fn()}
        onStarted={onStarted}
        autoStart
      />,
    );
    await flush();
    return { history, onStarted };
  }

  it('REQ-HIST-01: nasce a 1 minuto di tempo attivo, non prima; la partenza si conta subito', async () => {
    const { history, onStarted } = await startLong();
    expect(onStarted).toHaveBeenCalledTimes(1);
    await advance(30_000);
    await press('Pausa');
    fake.now += 600_000; // la pausa non è tempo attivo
    await resume();
    await advance(29_999);
    expect(history.add).not.toHaveBeenCalled();
    await advance(1);
    expect(history.add.mock.calls).toEqual([[{ ...newEntry, durationMs: 60_000 }]]);
    await advance(5000);
    expect(history.finish).toHaveBeenLastCalledWith(7, {
      durationMs: 65_000,
      completed: false,
      exercisesCompleted: 0,
      roundsCompleted: 0,
    });
  });

  it('REQ-HIST-01: la fine completa crea la voce anche con tutto saltato e sotto il minuto', async () => {
    const { history } = await startLong();
    // Conto, esercizi, riposo e transizione: si salta tutto.
    for (let i = 0; i < 10 && !outcome(); i++) {
      await advance(100);
      fireEvent.click(screen.getByRole('button', { name: /^Salta/ }));
      await flush();
    }
    expect(outcome()).toBe('Completato');
    expect(history.add.mock.calls).toEqual([
      [{ ...newEntry, completed: true, durationMs: 900, roundsCompleted: 2 }],
    ]);
  });

  it('REQ-HIST-01: "Termina" prima di un minuto e senza esercizi non scrive', async () => {
    const { history } = await startLong();
    await advance(59_000);
    await press('Pausa');
    await press('Termina allenamento');
    await press('Sì, termina');
    expect(outcome()).toBe('Interrotto');
    expect(history.add).not.toHaveBeenCalled();
    expect(history.finish).not.toHaveBeenCalled();
  });
});

describe('WorkoutSession: la settimana nel finale (REQ-RUN-15)', () => {
  /** `startedAt` mockato: martedì 14/11/2023. */
  const START = 1_700_000_000_000;
  const DAY = 86_400_000;
  const saved = (id: number, startedAt: number) => ({ ...newEntry, id, startedAt });
  const ordinal = () => text('.summary-ordinal')!.trim();
  const shown = () => !document.querySelector('.summary-week')!.hasAttribute('data-empty');
  const done = () =>
    [...document.querySelectorAll('.summary-days li')]
      .map((li) => (li.hasAttribute('data-done') ? 'x' : '.'))
      .join('');

  it('REQ-RUN-15: conta questo allenamento, letto dopo l’ultima scrittura', async () => {
    const history = fakeHistory();
    history.list.mockResolvedValue([
      saved(7, START),
      saved(2, START - DAY),
      saved(3, START - 1000),
      saved(4, START - 7 * DAY),
    ]);
    let release = () => {};
    history.finish.mockImplementationOnce(
      () => new Promise<void>((resolve) => (release = resolve)),
    );
    await mount({ history });
    await advance(23_000);
    await advance(2000);
    await advance(200_000);
    expect(history.list).not.toHaveBeenCalled();
    expect(shown()).toBe(false);
    release();
    await flush();
    expect(history.list.mock.invocationCallOrder[0]).toBeGreaterThan(
      history.finish.mock.invocationCallOrder.at(-1)!,
    );
    expect(ordinal()).toBe('Terzo della settimana');
    expect(done()).toBe('xx.....');
    expect(shown()).toBe(true);
  });

  it('REQ-RUN-15: iniziato domenica e finito lunedì, vale la settimana della partenza', async () => {
    const sunday = new Date(2023, 10, 19, 23, 59, 0).getTime();
    vi.mocked(Date.now).mockReturnValue(sunday);
    const history = fakeHistory();
    history.list.mockResolvedValue([saved(7, sunday), saved(2, sunday - DAY)]);
    await mount({ history });
    // Da qui è lunedì.
    vi.mocked(Date.now).mockReturnValue(sunday + 120_000);
    await advance(200_000);
    expect(ordinal()).toBe('Secondo della settimana');
    expect(done()).toBe('.....xx');
  });

  it.each([
    ['non si legge', () => Promise.reject(new Error('chiuso'))],
    ['non ha la voce', () => Promise.resolve([saved(2, START)])],
  ])('REQ-RUN-15: se lo storico %s, riga e giorni non si mostrano', async (_, list) => {
    const history = fakeHistory();
    history.list.mockImplementation(list);
    await mount({ history });
    await advance(200_000);
    expect(history.list).toHaveBeenCalled();
    expect(outcome()).toBe('Completato');
    expect(shown()).toBe(false);
    expect(ordinal()).toBe('');
  });

  it('REQ-RUN-15: dopo un avvio breve riga e giorni non si mostrano', async () => {
    const history = fakeHistory();
    history.list.mockResolvedValue([saved(7, START)]);
    await mount({ history });
    await advance(2000);
    await act(async () => visibility(true));
    await press('Termina allenamento');
    await press('Sì, termina');
    expect(outcome()).toBe('Interrotto');
    expect(shown()).toBe(false);
    expect(history.list).not.toHaveBeenCalled();
  });
});

describe('WorkoutSession: cartolina con il consiglio (REQ-TIP-01)', () => {
  const tip = USEFUL_TIPS[0]!;

  async function start({ countdownSec = 10, strict = false } = {}) {
    const onStarted = vi.fn();
    const history = fakeHistory();
    const feedback: Feedback = {
      unlock: vi.fn(() => Promise.resolve()),
      handle: vi.fn(),
      stop: vi.fn(),
    };
    const element = (
      <WorkoutSession
        workout={{ ...workout, countdownSec }}
        exerciseOf={exerciseOf}
        history={history}
        feedback={feedback}
        onExit={() => undefined}
        autoStart
        tip={tip}
        onStarted={onStarted}
      />
    );
    const view = render(strict ? <StrictMode>{element}</StrictMode> : element);
    await flush();
    return { ...view, element, onStarted };
  }

  const card = () => document.querySelector<HTMLButtonElement>('.tip-card');

  it('REQ-TIP-02: la partenza è contata una volta sola, anche in StrictMode', async () => {
    const { onStarted } = await start({ strict: true });
    await advance(12_000);
    await press('Pausa');
    await resume();
    expect(onStarted).toHaveBeenCalledOnce();
  });

  it('REQ-TIP-02: la frase della partenza non cambia durante l’allenamento', async () => {
    const { element, rerender } = await start();
    rerender(cloneElement(element, { tip: FUNNY_TIPS[0]! }));
    await advance(2000);
    expect(card()).toHaveTextContent(tip.text);
  });

  it('REQ-TIP-01: il tocco la chiude e non fa altro; il fuoco non finisce su BODY', async () => {
    await start();
    await advance(2000);
    card()!.focus();
    await act(async () => fireEvent.click(card()!));
    expect(count()).toBe('8');
    expect(text('.run-name')).toBe('Preparati');
    // Esce come quando se ne va da sola.
    expect(card()).toHaveClass('tip-out');
    await advance(250);
    expect(card()).toBeNull();
    expect(document.activeElement).toBe(document.querySelector('main'));
  });

  it('REQ-TIP-01 REQ-RUN-09: chiusa resta chiusa dopo pausa, ripresa e Ricomincia', async () => {
    await start();
    await advance(2000);
    await act(async () => fireEvent.click(card()!));
    await advance(500);
    await press('Pausa');
    await resume();
    expect(card()).toBeNull();
    await press('Pausa');
    await press('Ricomincia esercizio');
    await resume();
    await advance(2000);
    expect(count()).toBe('8');
    expect(card()).toBeNull();
  });

  it('REQ-TIP-01 REQ-RUN-09: non chiusa, dopo pausa e ripresa continua dallo stesso punto', async () => {
    await start();
    await advance(3000);
    await press('Pausa');
    fake.now += 60_000;
    await resume();
    expect(card()).not.toBeNull();
    await advance(3250);
    expect(card()).toBeNull();
  });

  it('REQ-TIP-01: "Salta" toglie la cartolina con il conto', async () => {
    await start();
    await advance(2000);
    await press('Salta preparazione');
    expect(card()).toBeNull();
  });

  it('REQ-TIP-01: con un conto di 3 s non compare', async () => {
    await start({ countdownSec: 3 });
    await advance(2000);
    expect(card()).toBeNull();
  });
});

describe('WorkoutSession: il conto dopo "Riprendi" (REQ-RUN-09)', () => {
  const resuming = () => document.querySelector('.run-resume') !== null;
  const meta = () => text('.run-meta');
  const button = (name: string) => screen.queryByRole('button', { name });
  const TICK = [{ sound: 'tick', vibrate: 'short' }];

  /** Nell'esercizio, a 2 s dall'inizio, in pausa; il conto è appena partito. */
  async function counting({ coach }: { coach?: CoachSession } = {}) {
    const history = fakeHistory();
    const cue = vi.fn();
    const feedback: Feedback = {
      unlock: vi.fn(() => Promise.resolve()),
      handle: vi.fn(),
      cue,
      stop: vi.fn(),
    };
    const backRef: { current: (() => boolean) | null } = { current: null };
    const view = render(
      <WorkoutSession
        workout={workout}
        exerciseOf={exerciseOf}
        history={history}
        feedback={feedback}
        onExit={vi.fn()}
        backRef={backRef}
        coach={coach}
        autoStart
      />,
    );
    await flush();
    await advance(5000);
    await press('Pausa');
    vi.mocked(feedback.unlock).mockClear();
    await press('Riprendi');
    return { ...view, history, feedback, cue, backRef };
  }

  it('REQ-RUN-09: 3, 2, 1 a schermo pieno con il nome e solo "Pausa", poi riprende da dov’era', async () => {
    await counting();
    expect(resuming()).toBe(true);
    expect(paused()).toBe(false);
    expect(count()).toBe('3');
    expect(text('.run-name')).toBe('Squat');
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Pausa',
    ]);
    expect(screen.getByRole('main')).toHaveFocus();
    await advance(999);
    expect(count()).toBe('3');
    await advance(1);
    expect(count()).toBe('2');
    await advance(1000);
    expect(count()).toBe('1');
    await advance(999);
    expect(count()).toBe('1');
    expect(resuming()).toBe(true);
    await advance(1);
    expect(resuming()).toBe(false);
    // Finito il conto, resta in ascolto del background solo il runner.
    expect(fake.watchers.size).toBe(1);
    // Restano 18 s: quelli di quando è entrata la pausa.
    expect(count()).toBe('18');
    await advance(1000);
    expect(count()).toBe('17');
  });

  it('REQ-RUN-09: il colore si riempie con il conto, nel colore del conto iniziale', async () => {
    await counting();
    const full = () => document.querySelector<HTMLElement>('.run-resume .l-full')!;
    expect(full().dataset['tone']).toBe('rest');
    expect(full().style.clipPath).toBe('inset(100% 0px 0px)');
    await advance(1500);
    expect(full().style.clipPath).toBe('inset(50% 0px 0px)');
  });

  it('REQ-RUN-09 / REQ-HIST-01: durante il conto nessun tempo passa e lo storico non cambia', async () => {
    const { history, feedback } = await counting();
    const before = meta();
    const handled = vi.mocked(feedback.handle).mock.calls.length;
    await advance(2900);
    expect(meta()).toBe(before);
    expect(before).toContain('00:05');
    expect(feedback.handle).toHaveBeenCalledTimes(handled);
    expect(history.add).not.toHaveBeenCalled();
    expect(history.finish).not.toHaveBeenCalled();
  });

  it.each([
    ['"Pausa"', () => press('Pausa')],
    [
      'il tasto Indietro',
      (session: Awaited<ReturnType<typeof counting>>) =>
        act(async () => void expect(session.backRef.current!()).toBe(true)),
    ],
    ['il background', () => act(async () => visibility(true))],
  ])('REQ-RUN-09 / REQ-RUN-14: %s annulla il conto', async (_, cancel) => {
    const session = await counting();
    await advance(1500);
    await cancel(session);
    expect(paused()).toBe(true);
    expect(resuming()).toBe(false);
    expect(fake.frame).toBeNull();
    // Il tempo del conto annullato non fa riprendere nulla.
    fake.now += 60_000;
    await flush();
    expect(paused()).toBe(true);
    expect(text('.pause-meta')).toContain('00:05');
    expect(session.cue).toHaveBeenCalledTimes(2);
    // Il conto seguente riparte da 3 e porta allo stesso punto.
    await press('Riprendi');
    expect(count()).toBe('3');
    await advance(3000);
    expect(count()).toBe('18');
  });

  it('REQ-RUN-14: tornare visibile non annulla il conto', async () => {
    await counting();
    await act(async () => visibility(false));
    expect(resuming()).toBe(true);
  });

  it('REQ-RUN-09 / REQ-AUD-04: nel tocco sblocca l’audio; un segnale a 3, a 2 e a 1', async () => {
    const { cue, feedback } = await counting();
    expect(feedback.unlock).toHaveBeenCalledTimes(1);
    // Il primo suono parte dal tocco, senza aspettare un fotogramma.
    expect(cue.mock.calls).toEqual([TICK]);
    expect(vi.mocked(feedback.unlock).mock.invocationCallOrder[0]).toBeLessThan(
      cue.mock.invocationCallOrder[0]!,
    );
    await advance(999);
    expect(cue).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(cue.mock.calls).toEqual([TICK, TICK]);
    await advance(500);
    await advance(500);
    expect(cue.mock.calls).toEqual([TICK, TICK, TICK]);
    await advance(1000);
    expect(resuming()).toBe(false);
    expect(cue).toHaveBeenCalledTimes(3);
  });

  it('REQ-RUN-09: due tocchi su "Riprendi" fanno un solo conto', async () => {
    await mount();
    await advance(5000);
    await press('Pausa');
    const again = screen.getByRole('button', { name: 'Riprendi' });
    await act(async () => {
      fireEvent.click(again);
      fireEvent.click(again);
    });
    expect(resuming()).toBe(true);
    await advance(3000);
    expect(count()).toBe('18');
  });

  it('REQ-RUN-09 / REQ-NFR-05: il conto è annunciato una volta sola', async () => {
    await counting();
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Si riprende tra 3 secondi: Squat');
    const changes = vi.fn();
    const observer = new MutationObserver(changes);
    observer.observe(status, { childList: true, characterData: true, subtree: true });
    await advance(1000);
    await advance(1000);
    await flush();
    expect(changes).not.toHaveBeenCalled();
    observer.disconnect();
  });

  it('REQ-RUN-09: la figura è ferma nel punto da cui riparte', async () => {
    await counting();
    const figure = () => document.querySelector('.run-figure svg')!.innerHTML;
    const first = figure();
    await advance(1300);
    expect(figure()).toBe(first);
    await advance(1700);
    expect(figure()).toBe(first);
  });

  it('REQ-RUN-09: la figura del conto è la posa da cui l’esercizio riparte', async () => {
    await counting();
    const figure = () => document.querySelector('.run-figure svg')!.innerHTML;
    const counted = figure();
    await advance(3000);
    expect(figure()).toBe(counted);
    // La posa non è quella iniziale: dopo un ciclo e mezzo si vede la differenza.
    await advance(700);
    expect(figure()).not.toBe(counted);
  });

  it('REQ-RUN-09: "Pausa" durante il conto riporta alla pausa con il fuoco e i quattro comandi', async () => {
    await counting();
    await press('Pausa');
    for (const name of ['Riprendi', 'Ricomincia esercizio', 'Salta esercizio']) {
      expect(button(name)).not.toBeNull();
    }
  });

  it.each([
    [14, false],
    [15, true],
  ])('REQ-RUN-13: nel conto, nome di %i caratteri, corpo ridotto = %s', (length, long) => {
    render(
      <ResumeScreen
        snapshot={fixtures.reps}
        exerciseOf={(id) => ({ ...exerciseOf(id), name: 'a'.repeat(length) })}
        elapsedMs={0}
        onPause={vi.fn()}
        reducedMotion={false}
      />,
    );
    expect(document.querySelector('.run-name')!.classList.contains('run-name-long')).toBe(long);
  });

  it.each([
    ['conto iniziale', 1000, '2', () => act(async () => visibility(true))],
    ['riposo', 25_000, '23', () => press('Pausa')],
    ['transizione', 50_000, '3', () => press('Pausa')],
  ])('REQ-RUN-09: nella fase %s "Riprendi" riprende subito', async (_, at, left, pause) => {
    const { feedback } = await mount();
    await advance(at);
    await pause();
    vi.mocked(feedback.handle).mockClear();
    await press('Riprendi');
    expect(resuming()).toBe(false);
    expect(paused()).toBe(false);
    expect(count()).toBe(left);
    expect(button('Pausa')).not.toBeNull();
  });

  it('REQ-RUN-09 / REQ-COA-02: con il Coach vale lo stesso conto; poi il Coach riprende', async () => {
    const coach: CoachSession = {
      prepare: () => Promise.resolve(),
      bind: () => () => undefined,
      subscribe: () => () => undefined,
      getView: () => view,
      stream: () => null,
      setSlot: () => undefined,
      dispose: () => undefined,
      Mirror: ({ controls }) => <div className="coach-mirror">{controls}</div>,
    };
    const view = {
      mirror: { message: 'Mettiti in piedi.' },
      edge: null,
      sagoma: false,
      hint: null,
      guideFromMs: null,
      counted: false,
      lunges: false,
      failure: null,
    };
    await counting({ coach });
    const mirror = () => document.querySelector('.coach-mirror');
    expect(resuming()).toBe(true);
    expect(mirror()).toBeNull();
    await advance(3000);
    expect(mirror()).not.toBeNull();
  });
});
