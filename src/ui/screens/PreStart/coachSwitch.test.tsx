// L'interruttore "Coach" e l'allenamento con il Coach acceso (T-935): Coach finto.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG } from '../../../content';
import type { Workout } from '../../../domain/model/types';
import type { Feedback } from '../../../feedback';
import type { HistoryRepo } from '../../../storage';
import { CoachMirror } from '../Coach/CoachMirror';
import type { CoachSession, CoachView, Preparing } from '../Coach/types';
import { PreStartFlow } from './PreStartFlow';

const workout: Workout = {
  id: 'gambe-base',
  name: 'Gambe e glutei',
  description: 'd',
  categories: ['core'],
  level: 'intermedio',
  equipment: 'nessuna',
  countdownSec: 3,
  transitionSec: 5,
  blocks: [
    {
      rounds: 1,
      steps: [
        { kind: 'reps', exerciseId: 'squat', reps: 3 },
        { kind: 'reps', exerciseId: 'affondi', reps: 3 },
      ],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 0,
    },
  ],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const HIDDEN: CoachView = {
  mirror: null,
  edge: null,
  sagoma: false,
  hint: null,
  guideFromMs: null,
  counted: false,
  lunges: false,
  failure: null,
};

function fakeCoach() {
  let view = HIDDEN;
  const listeners = new Set<() => void>();
  let settle!: { ok: () => void; fail: (error: unknown) => void };
  let progress!: (step: Preparing) => void;
  const session = {
    prepare: vi.fn((onProgress: (step: Preparing) => void) => {
      progress = onProgress;
      return new Promise<void>((ok, fail) => (settle = { ok, fail }));
    }),
    bind: vi.fn<CoachSession['bind']>(() => vi.fn()),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getView: () => view,
    stream: () => null,
    setSlot: vi.fn(),
    dispose: vi.fn(),
    Mirror: CoachMirror,
  };
  const create = vi.fn(() => session);
  const load = vi.fn(async () => ({ createCoachSession: create }));
  return {
    session,
    create,
    load,
    progress: (step: Preparing) => act(async () => progress(step)),
    ready: () => act(async () => settle.ok()),
    settled: () => settle,
    fail: (error: unknown) => act(async () => settle.fail(error)),
    show: (change: Partial<CoachView>) =>
      act(async () => {
        view = { ...view, ...change };
        for (const listener of listeners) listener();
      }),
  };
}

interface Options {
  coach?: boolean;
  of?: Workout;
  strict?: boolean;
  load?: () => Promise<never>;
}

async function mount({ coach = true, of = workout, strict = false, load }: Options = {}) {
  const fake = fakeCoach();
  const feedback: Feedback = {
    unlock: vi.fn(() => Promise.resolve()),
    handle: vi.fn(),
    stop: vi.fn(),
  };
  const history = {
    add: vi.fn<HistoryRepo['add']>(() => Promise.resolve(1)),
    finish: vi.fn<HistoryRepo['finish']>(() => Promise.resolve()),
    list: vi.fn<HistoryRepo['list']>(() => Promise.resolve([])),
  };
  const flow = (
    <PreStartFlow
      workout={of}
      exerciseOf={(id) => CATALOG.exercises[id]!}
      history={history}
      feedback={feedback}
      onExit={vi.fn()}
      coach={coach}
      loadCoach={load ?? fake.load}
    />
  );
  const view = render(strict ? <StrictMode>{flow}</StrictMode> : flow);
  await act(async () => {});
  return { ...view, fake, feedback };
}

const press = async (name: string | RegExp, role = 'button') => {
  fireEvent.click(screen.getByRole(role, { name }));
  await act(async () => {});
};
const toggle = () => screen.queryByRole('switch', { name: 'Coach' });
const flip = () => press('Coach', 'switch');
const duration = () => screen.getByTestId('duration').textContent;
const status = () => document.querySelector('.pre-coach [role="status"]')!.textContent;
const text = (selector: string) => document.querySelector(selector)?.textContent ?? null;

describe('dove compare (T-935)', () => {
  it.each([
    ['senza la scelta di visibilità', { coach: false }],
    ['a un altro livello', { of: { ...workout, level: 'principiante' as const } }],
    ['in un altro allenamento', { of: { ...workout, id: 'altro' } }],
  ])('non compare %s', async (_, options) => {
    const { fake } = await mount(options);
    expect(toggle()).toBeNull();
    expect(duration()).not.toContain('circa');
    expect(fake.load).not.toHaveBeenCalled();
  });

  it.each(['gambe-base', 'circuito-classico'])('compare in %s, spento', async (id) => {
    const { fake } = await mount({ of: { ...workout, id } });
    expect(toggle()).toHaveAttribute('aria-checked', 'false');
    expect(toggle()).toHaveAccessibleDescription(
      'Conta le ripetizioni con la fotocamera. La prima volta scarica circa 21 MB. Nessuna immagine è salvata o inviata.',
    );
    expect(fake.load).not.toHaveBeenCalled();
    expect(status()).toBe('');
  });
});

describe('accensione (REQ-COA-06)', () => {
  it('avanzamento, "circa", "Inizia" fermo; poi pronto', async () => {
    const { fake, feedback } = await mount();
    await flip();
    expect(toggle()).toHaveAttribute('aria-checked', 'true');
    expect(status()).toBe('Preparo il Coach…');
    expect(duration()).toMatch(/^circa /);
    expect(screen.getByRole('button', { name: 'Inizia' })).toHaveAttribute('aria-disabled', 'true');
    await press('Inizia');
    expect(feedback.unlock).not.toHaveBeenCalled();
    await fake.progress({ stage: 'camera' });
    expect(status()).toBe('Consenti l’uso della fotocamera.');
    expect(screen.queryByRole('progressbar')).toBeNull();
    await fake.progress({ stage: 'download', received: 5_400_000, total: 20_873_921 });
    expect(status()).toBe('Scarico il Coach: 5 di 21 MB');
    expect(screen.getByRole('progressbar', { name: 'Scaricamento del Coach' })).toHaveAttribute(
      'value',
      '5400000',
    );
    await fake.progress({ stage: 'load' });
    expect(status()).toBe('Preparo il rilevamento…');
    await fake.ready();
    expect(status()).toContain('Coach pronto.');
    expect(screen.queryByRole('button', { name: 'Annulla' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Inizia' })).not.toHaveAttribute('aria-disabled');
  });

  it.each(['Annulla', 'interruttore'])('%s: si spegne e libera tutto', async (how) => {
    const { fake } = await mount();
    await flip();
    if (how === 'Annulla') await press('Annulla');
    else await flip();
    expect(fake.session.dispose).toHaveBeenCalledTimes(1);
    expect(toggle()).toHaveAttribute('aria-checked', 'false');
    expect(duration()).not.toContain('circa');
    // La preparazione superata non riaccende niente.
    await fake.fail({ kind: 'detector' });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(toggle()).toHaveAttribute('aria-checked', 'false');
  });

  it('la preparazione superata non tocca quella nuova', async () => {
    const { fake } = await mount();
    await flip();
    const [oldProgress] = fake.session.prepare.mock.calls[0]!;
    const oldReady = fake.settled();
    await press('Annulla');
    await act(async () => oldReady.ok());
    expect(toggle()).toHaveAttribute('aria-checked', 'false');
    expect(status()).toBe('');
    await flip();
    await act(async () => oldProgress({ stage: 'load' }));
    expect(status()).toBe('Preparo il Coach…');
  });

  it('spento prima che il codice arrivi: non si crea nessun Coach', async () => {
    const { fake } = await mount();
    fireEvent.click(toggle()!);
    fireEvent.click(toggle()!);
    await act(async () => {});
    expect(fake.create).not.toHaveBeenCalled();
  });

  it.each([
    ['denied', 'Non hai dato il permesso di usare la fotocamera. Consentilo e riprova.'],
    ['missing', 'Non trovo una fotocamera.'],
    ['busy', 'La fotocamera è occupata. Chiudi l’altra app e riprova.'],
    ['camera', 'La fotocamera non parte.'],
    ['network', 'Non riesco a scaricare il Coach. Controlla la rete e riprova.'],
    ['quota', 'Non c’è abbastanza spazio sul dispositivo. Libera spazio e riprova.'],
    ['damaged', 'I file del Coach non tornano. Chiudi l’app, riaprila e riprova.'],
    ['detector', 'Il rilevamento non parte. Chiudi l’app, riaprila e riprova.'],
    [undefined, 'Il Coach non si carica: forse l’app è cambiata. Chiudila, riaprila e riprova.'],
  ])('errore %s: parole semplici, si può iniziare senza', async (kind, message) => {
    const { fake } = await mount();
    await flip();
    await fake.fail({ kind });
    expect(screen.getByRole('alert')).toHaveTextContent(`${message} Puoi iniziare senza Coach.`);
    expect(toggle()).toHaveAttribute('aria-checked', 'false');
    expect(fake.session.dispose).toHaveBeenCalled();
    await press('Riprova');
    expect(screen.queryByRole('alert')).toBeNull();
    await fake.ready();
    expect(status()).toContain('Coach pronto.');
    await press('Inizia');
    expect(fake.session.bind).toHaveBeenCalled();
  });

  it('il codice del Coach non si carica (app cambiata online)', async () => {
    await mount({ load: () => Promise.reject(new TypeError('import fallito')) });
    await flip();
    expect(screen.getByRole('alert')).toHaveTextContent('forse l’app è cambiata');
  });

  it('dopo un errore si inizia senza Coach', async () => {
    const { fake } = await mount();
    await flip();
    await fake.fail({ kind: 'denied' });
    await press('Inizia');
    expect(fake.session.bind).not.toHaveBeenCalled();
    expect(text('.run-countdown .run-count')).toBe('3');
  });

  it('un altro livello, da un’altra scheda, spegne il Coach', async () => {
    const view = await mount();
    await flip();
    view.rerender(
      <PreStartFlow
        workout={{ ...workout, level: 'avanzato' }}
        exerciseOf={(id) => CATALOG.exercises[id]!}
        history={{ add: vi.fn(), finish: vi.fn(), list: vi.fn() }}
        feedback={view.feedback}
        onExit={vi.fn()}
        coach
        loadCoach={view.fake.load}
      />,
    );
    await act(async () => {});
    expect(view.fake.session.dispose).toHaveBeenCalled();
  });

  it('uscendo dalla schermata si libera tutto', async () => {
    const { fake, unmount } = await mount({ strict: true });
    await flip();
    await fake.ready();
    expect(fake.session.dispose).not.toHaveBeenCalled();
    unmount();
    expect(fake.session.dispose).toHaveBeenCalledTimes(1);
  });
});

describe('revisione T-935, round 1', () => {
  it('3: perso dopo "pronto": niente più "Coach pronto", il motivo e "Riprova"', async () => {
    const { fake } = await mount();
    await flip();
    await fake.ready();
    await fake.show({ failure: 'lost' });
    expect(status()).toBe('');
    expect(toggle()).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'La fotocamera si è chiusa. Riprova. Puoi iniziare senza Coach.',
    );
    expect(fake.session.dispose).toHaveBeenCalled();
    fake.session.getView = () => HIDDEN;
    await press('Riprova');
    await fake.ready();
    expect(status()).toContain('Coach pronto.');
  });

  it('3: perso tra la fine della preparazione e l’ascolto', async () => {
    const { fake } = await mount();
    await flip();
    await fake.show({ failure: 'detector' });
    await fake.ready();
    expect(screen.getByRole('alert')).toHaveTextContent('Il rilevamento non parte.');
  });

  it('3: in allenamento la schermata di partenza non lo spegne', async () => {
    const { fake } = await mount();
    await flip();
    await fake.ready();
    await press('Inizia');
    await fake.show({ failure: 'lost' });
    expect(fake.session.dispose).not.toHaveBeenCalled();
  });

  it('5: l’errore è portato in vista', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    try {
      const { fake } = await mount();
      await flip();
      expect(scroll).not.toHaveBeenCalled();
      await fake.fail({ kind: 'denied' });
      expect(scroll).toHaveBeenCalledTimes(1);
      expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
    } finally {
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    }
  });
});

async function running() {
  const h = await mount();
  await flip();
  await h.fake.ready();
  await press('Inizia');
  // Per i primi istanti del conto iniziale i tocchi non valgono.
  await act(async () => vi.advanceTimersByTimeAsync(800));
  return h;
}

describe('allenamento con il Coach (T-935)', () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['performance', 'requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout'],
    });
  });
  afterEach(() => vi.useRealTimers());

  it('il Coach riceve il runner prima della partenza e il catalogo', async () => {
    const { fake, feedback, unmount } = await running();
    expect(fake.session.bind).toHaveBeenCalledTimes(1);
    const [runner, signals, lookup] = fake.session.bind.mock.calls[0]!;
    expect(runner.getSnapshot().state.coach?.counted).toContain('squat');
    expect(signals).toBe(feedback);
    expect(lookup('squat')).toBe(CATALOG.exercises['squat']);
    const unbind = fake.session.bind.mock.results[0]!.value as () => void;
    unmount();
    expect(unbind).toHaveBeenCalled();
    expect(fake.session.dispose).toHaveBeenCalled();
  });

  it('posizione: specchio al posto della schermata, con guida e comandi', async () => {
    const { fake } = await running();
    await press('Salta preparazione');
    await fake.show({ mirror: { message: 'Resta fermo.' }, guideFromMs: 0 });
    expect(screen.getByTestId('coach-message').textContent).toBe('Resta fermo.');
    expect(text('.coach-name')).toBe('Squat');
    expect(screen.getByLabelText('Tu nella fotocamera')).toBeInstanceOf(HTMLVideoElement);
    expect(text('.coach-mirror .run-meta')).toContain('Giro 1 di 1');
    expect(screen.getByRole('img', { name: 'Squat' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pausa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salta esercizio' })).toBeInTheDocument();
    expect(document.querySelector('.level')).toBeNull();
  });

  it('serie: sagoma, suggerimento e bordo', async () => {
    const { fake } = await running();
    await press('Salta preparazione');
    await fake.show({ sagoma: true, hint: 'Via!', edge: 'left' });
    expect(text('.level > .l-empty .run-sub')).toBe('Via!');
    expect(document.querySelector('main')).toHaveClass('run-coach-set');
    expect(fake.session.setSlot).toHaveBeenLastCalledWith(document.querySelector('.coach-mini'));
    expect(screen.getByTestId('edge')).toHaveClass('coach-edge-left');
    await fake.show({ sagoma: false, edge: null, hint: '' });
    expect(document.querySelector('.coach-mini')).toBeNull();
    expect(document.querySelector('main')).not.toHaveClass('run-coach-set');
    expect(screen.queryByTestId('edge')).toBeNull();
  });

  it.each([
    [{ counted: false, lunges: false }, false, false],
    [{ counted: true, lunges: false }, true, false],
    [{ counted: true, lunges: true }, true, true],
  ])('riepilogo %o', async (view, question, lunges) => {
    const { fake } = await running();
    await fake.show(view);
    await press('Pausa');
    await press('Termina allenamento');
    await press('Sì, termina');
    expect(screen.queryByRole('heading', { name: 'Il conto era giusto?' }) !== null).toBe(question);
    expect(screen.queryByText('Negli affondi possono contare anche i mezzi.') !== null).toBe(
      lunges,
    );
  });
});
