import 'fake-indexeddb/auto';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { cloneElement, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FUNNY_TIPS, USEFUL_TIPS } from '../../../content';
import type { Workout } from '../../../domain/model/types';
import type { Feedback } from '../../../feedback';
import { defaultRunnerDeps, type RunnerDeps } from '../../../runner';
import { createHistoryRepo, openDatabase, type HistoryRepo } from '../../../storage';
import { exerciseOf } from '../Run/fixtures';
import { WorkoutSession } from './WorkoutSession';

const fake = vi.hoisted(() => ({
  now: 0,
  frame: null as (() => void) | null,
  visibility: null as ((hidden: boolean) => void) | null,
}));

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
        fake.visibility = cb;
        return () => undefined;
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

/** Valori scritti con `finish`, in ordine. */
const writes = (history: ReturnType<typeof fakeHistory>) =>
  history.finish.mock.calls.map(([id, result]) => {
    expect(id).toBe(7);
    return result;
  });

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

const text = (selector: string) => document.querySelector(selector)?.textContent ?? null;
const paused = () => document.querySelector('.pause') !== null;
const count = () => text('.run-count');
const results = () =>
  [...document.querySelectorAll('.summary-row dd')].map((e) => e.textContent).join(' ');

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
    if (phase === 'countdown') await act(async () => fake.visibility!(true));
    else await press('Pausa');
    expect(paused()).toBe(true);
    return session;
  }

  const remaining = (ms: number) => String(ms / 1000);

  it.each(phases)('REQ-RUN-09: %s, Riprendi continua dallo stesso tempo', async (phase) => {
    await pauseIn(phase);
    fake.now += 60_000;
    await press('Riprendi');
    expect(paused()).toBe(false);
    expect(text('.run-name')).toBe(PHASES[phase].name);
    expect(count()).toBe(remaining(PHASES[phase].duration - 2000));
  });

  it.each(phases)('REQ-RUN-09: %s, Ricomincia resta in pausa e riparte da capo', async (phase) => {
    await pauseIn(phase);
    await press('Ricomincia esercizio');
    expect(paused()).toBe(true);
    await press('Riprendi');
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
    await press('Riprendi');
    expect(text('.run-name')).toBe(next.name);
    expect(count()).toBe(next.start);
  });

  it.each(phases)('REQ-RUN-09: %s, Termina e Annulla non cambiano lo stato', async (phase) => {
    const { history } = await pauseIn(phase);
    const before = text('.pause-meta');
    const written = writes(history).length;
    await press('Termina allenamento');
    await press('Annulla');
    expect(text('.pause-meta')).toBe(before);
    expect(history.finish).toHaveBeenCalledTimes(written);
    await press('Riprendi');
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
      const written = writes(history).length;
      await press('Termina allenamento');
      await press('Sì, termina');
      expect(text('h1')).toBe('Allenamento interrotto');
      expect(results()).toBe(shown);
      const [, exercises, rounds] = shown.split(' ');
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
  it('REQ-HIST-01: autoStart avvia e crea una sola voce non completata', async () => {
    const { history, feedback } = await mount();
    expect(count()).toBe('3');
    expect(feedback.unlock).toHaveBeenCalledTimes(1);
    await advance(4000);
    await press('Pausa');
    await press('Riprendi');
    expect(history.add.mock.calls).toEqual([[newEntry]]);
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
    expect(text('h1')).toBe('Allenamento completato');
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
    await press('Pausa');
    await press('Termina allenamento');
    await press('Sì, termina');
    expect(text('h1')).toBe('Allenamento interrotto');
    expect(results()).toBe('00:36 0 1');
    expect(writes(history).at(-1)).toEqual({
      durationMs: 36_000,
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
    expect(text('h1')).toBe('Allenamento completato');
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
      await advance(200_000);
      expect(text('h1')).toBe('Allenamento completato');
      // Dopo un salvataggio fallito seguono gli altri; senza voce non si scrive nulla.
      expect(writes(history).filter((r) => r.completed)).toHaveLength(add ? 0 : 1);
      if (add) expect(history.finish).not.toHaveBeenCalled();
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
    await advance(3000); // cambio di passo: inizia l'esercizio
    expect(writes(history)).toEqual([partial(3000)]);
    for (let i = 0; i < 19; i++) await advance(100); // 4,9 s
    await advance(99); // 4,999 s
    expect(writes(history)).toEqual([partial(3000)]);
    await advance(1); // 5 s
    expect(writes(history)).toEqual([partial(3000), partial(5000)]);
    for (let i = 0; i < 100; i++) await advance(100); // fino a 15 s
    expect(writes(history)).toEqual([3000, 5000, 10_000, 15_000].map((ms) => partial(ms)));
  });

  it('REQ-HIST-01: all’avvio non riscrive la voce appena creata', async () => {
    const { history } = await mount();
    await advance(100);
    await advance(2800);
    expect(history.add).toHaveBeenCalledTimes(1);
    expect(history.finish).not.toHaveBeenCalled();
  });

  it('REQ-HIST-01: salva a ogni cambio di passo, con i valori del riepilogo', async () => {
    const { history } = await mount();
    await advance(3000);
    await advance(20_000); // fine del primo esercizio
    expect(writes(history).at(-1)).toEqual(partial(23_000, 1, 1));
    expect(writes(history)).toHaveLength(2);
  });

  it.each([
    ['Pausa', () => press('Pausa')],
    ['background', () => act(async () => fake.visibility!(true))],
  ])('REQ-HIST-01: salva a ogni pausa (%s); in pausa il tempo non scrive', async (_, pause) => {
    const { history } = await mount();
    await advance(3000);
    await advance(1200);
    fake.now += 500; // il tempo passato prima della pausa, senza fotogrammi
    await pause();
    expect(writes(history)).toEqual([partial(3000), partial(4700)]);
    fake.now += 60_000;
    await press('Ricomincia esercizio');
    expect(writes(history)).toHaveLength(2);
    await press('Salta esercizio'); // cambio di passo in pausa
    expect(writes(history).at(-1)).toEqual(partial(4700, 0, 1));
    expect(writes(history)).toHaveLength(3);
  });

  it('REQ-HIST-01: il salvataggio finale è l’ultimo, anche se un parziale è lento', async () => {
    const history = fakeHistory();
    let release = () => {};
    history.finish.mockImplementationOnce(
      () => new Promise<void>((resolve) => (release = resolve)),
    );
    await mount({ history });
    await advance(3000);
    await advance(200_000);
    expect(text('h1')).toBe('Allenamento completato');
    // Finché il parziale non è scritto, il finale aspetta: non può essere sovrascritto.
    expect(writes(history)).toEqual([partial(3000)]);
    release();
    await flush();
    expect(writes(history).map((r) => r.completed)).toEqual([false, true]);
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
    await advance(3000);
    await advance(2000);
    expect(count()).toBe('18');
    expect(writes(history)).toEqual([partial(3000), partial(5000)]);
  });
});

describe('WorkoutSession con lo storico vero (REQ-HIST-01)', () => {
  it('REQ-HIST-01: smontata a metà, resta una voce interrotta con la durata raggiunta', async () => {
    const db = openDatabase('session-closed');
    const repo = createHistoryRepo(db);
    const { unmount } = await mount({ history: repo as ReturnType<typeof fakeHistory> });
    await advance(3000);
    await advance(9000);
    unmount();
    await vi.waitFor(async () =>
      expect(await repo.list()).toEqual([{ ...newEntry, id: 1, durationMs: 12_000 }]),
    );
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
    await press('Riprendi');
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
    await press('Riprendi');
    expect(card()).toBeNull();
    await press('Pausa');
    await press('Ricomincia esercizio');
    await press('Riprendi');
    await advance(2000);
    expect(count()).toBe('8');
    expect(card()).toBeNull();
  });

  it('REQ-TIP-01 REQ-RUN-09: non chiusa, dopo pausa e ripresa continua dallo stesso punto', async () => {
    await start();
    await advance(3000);
    await press('Pausa');
    fake.now += 60_000;
    await press('Riprendi');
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
