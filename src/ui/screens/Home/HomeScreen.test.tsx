import { act, cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BodyFigure, cycleSeconds } from '../../../animation';
import { CATALOG } from '../../../content';
import type { Category, Workout } from '../../../domain/model';
import { HOME_CHOICES, HomeScreen, levelOf, minutesAt, type HomeScreenProps } from './HomeScreen';

const catalog = CATALOG.exercises;
let frames: FrameRequestCallback[];
let cancelled: number[];

beforeEach(() => {
  frames = [];
  cancelled = [];
  vi.stubGlobal('requestAnimationFrame', (loop: FrameRequestCallback) => frames.push(loop));
  vi.stubGlobal('cancelAnimationFrame', (id: number) => cancelled.push(id));
  // jsdom non ha i dialoghi modali.
  HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
    this.open = true;
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function workout(id: string, category: Category, exerciseId = 'plank'): Workout {
  return {
    id,
    name: `Nome ${id}`,
    description: 'd',
    categories: [category],
    level: 'principiante',
    equipment: 'tappetino',
    countdownSec: 0,
    transitionSec: 5,
    blocks: [
      {
        rounds: 1,
        steps: [{ kind: 'time', exerciseId, seconds: 90 }],
        restBetweenStepsSec: 0,
        restBetweenRoundsSec: 30,
      },
    ],
  };
}

const WORKOUTS = [workout('a', 'core'), workout('b', 'cardio', 'squat')];

function show(
  workouts: Workout[] = WORKOUTS,
  {
    minutes = 20,
    category = HOME_CHOICES.category,
    categoryOpen = false,
    lastDone = new Map() as ReadonlyMap<string, number>,
  } = {},
) {
  const spies = {
    onChoose: vi.fn(),
    onOpenSheet: vi.fn(),
    onCloseSheet: vi.fn(),
    onLevel: vi.fn(),
    onStart: vi.fn<HomeScreenProps['onStart']>(),
    onDetails: vi.fn<HomeScreenProps['onDetails']>(),
    onList: vi.fn(),
    onHistory: vi.fn(),
    onSettings: vi.fn(),
  };
  function Home({ open, done }: { open: boolean; done: ReadonlyMap<string, number> }) {
    const [choices, setChoices] = useState({ minutes, category });
    return (
      <HomeScreen
        {...spies}
        workouts={workouts}
        catalog={catalog}
        lastDone={done}
        choices={choices}
        level="principiante"
        sheetOpen={open}
        onChoose={(change) => {
          spies.onChoose(change);
          setChoices((now) => ({ ...now, ...change }));
        }}
      />
    );
  }
  const view = render(<Home open={categoryOpen} done={lastDone} />);
  return {
    ...spies,
    unmount: view.unmount,
    setOpen: (open: boolean) => view.rerender(<Home open={open} done={lastDone} />),
    setDone: (done: ReadonlyMap<string, number>) =>
      view.rerender(<Home open={categoryOpen} done={done} />),
  };
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const less = '5 minuti in meno';
const more = '5 minuti in più';
const main = () => document.querySelector<HTMLElement>('main')!;
const inMain = (selector: string) => [...main().querySelectorAll<HTMLElement>(selector)];
/** Testo uguale nei due strati. */
const both = (selector: string) => inMain(selector).map((el) => el.textContent);
/** Frazione piena mostrata dallo strato sopra. */
const fill = () => {
  const clip = document.querySelector<HTMLElement>('.l-full')!.style.clipPath;
  return 1 - parseFloat(clip.slice('inset('.length)) / 100;
};
const status = () => screen.getByRole('status').textContent;

describe('levelOf / minutesAt', () => {
  it('REQ-HOME-05: 45% a 10 minuti, 89% a 30, lineare (D-101)', () => {
    expect(levelOf(10)).toBeCloseTo(0.45, 10);
    expect(levelOf(20)).toBeCloseTo(0.67, 10);
    expect(levelOf(30)).toBeCloseTo(0.89, 10);
  });

  it('REQ-HOME-05: il colore sceglie passi di 5 minuti, tra 10 e 30', () => {
    for (const minutes of [10, 15, 20, 25, 30]) expect(minutesAt(levelOf(minutes))).toBe(minutes);
    // Arrotonda al passo più vicino, non per difetto né per eccesso.
    expect(minutesAt(levelOf(12.4))).toBe(10);
    expect(minutesAt(levelOf(12.6))).toBe(15);
    expect(minutesAt(levelOf(27.4))).toBe(25);
    expect(minutesAt(0.3)).toBe(10);
    expect(minutesAt(0)).toBe(10);
    expect(minutesAt(0.94)).toBe(30);
    expect(minutesAt(1)).toBe(30);
  });
});

describe('HomeScreen', () => {
  it('REQ-SUG-01: propone il meno recente; "Inizia" e "Vedi esercizi" usano la proposta mostrata', () => {
    // 10 minuti: tutti e due entro i 2 minuti.
    const { onStart, onDetails, setDone } = show(WORKOUTS, {
      minutes: 10,
      lastDone: new Map([['a', 1]]),
    });
    const name = () => screen.getByRole('heading', { level: 2 }).textContent;
    expect(name()).toBe('Nome b');
    press('Inizia');
    press('Vedi esercizi');
    expect(onStart.mock.calls[0]![0].id).toBe('b');
    expect(onDetails.mock.calls[0]![0].id).toBe('b');
    setDone(
      new Map([
        ['a', 1],
        ['b', 2],
      ]),
    );
    expect(name()).toBe('Nome a');
  });

  it('REQ-HOME-01 / REQ-HOME-05 / REQ-SUG-01: 20 minuti, proposta, colore', () => {
    const { onStart, onDetails } = show();
    expect(both('.home-minutes')).toEqual(['20', '20']);
    expect(fill()).toBeCloseTo(levelOf(20), 6);
    // 5 giri da 90 s e 4 riposi da 30 s: 570 s, il più vicino a 20 minuti.
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Nome a');
    expect(both('.home-proposal p')).toEqual(['09:30', '09:30']);
    expect(both('.home-word')).toEqual(['allenarmi', 'allenarmi']);
    press('Inizia');
    press('Vedi esercizi');
    for (const spy of [onStart, onDetails]) {
      expect(spy).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ id: 'a', blocks: [expect.objectContaining({ rounds: 5 })] }),
      );
    }
  });

  it('REQ-HOME-01 / REQ-HOME-06: elenco, storico e impostazioni', () => {
    const { onList, onHistory, onSettings, onStart } = show();
    press('Tutti gli allenamenti');
    press('Storico');
    press('Impostazioni');
    for (const spy of [onList, onHistory, onSettings]) expect(spy).toHaveBeenCalledOnce();
    expect(onStart).not.toHaveBeenCalled();
  });

  it('REQ-HOME-05: − e + cambiano di 5 e si fermano ai limiti', () => {
    const { onChoose } = show(WORKOUTS, { minutes: 15 });
    expect(button(less)).toHaveAttribute('aria-disabled', 'false');
    press(less);
    expect(both('.home-minutes')).toEqual(['10', '10']);
    expect(fill()).toBeCloseTo(0.45, 6);
    expect(button(less)).toHaveAttribute('aria-disabled', 'true');
    press(less);
    expect(onChoose.mock.calls).toEqual([[{ minutes: 10 }]]);

    for (let i = 0; i < 4; i++) press(more);
    expect(both('.home-minutes')).toEqual(['30', '30']);
    expect(fill()).toBeCloseTo(0.89, 6);
    expect(button(more)).toHaveAttribute('aria-disabled', 'true');
    onChoose.mockClear();
    press(more);
    expect(onChoose).not.toHaveBeenCalled();
    expect(button(less)).toHaveAttribute('aria-disabled', 'false');
  });

  it('REQ-HOME-05: le frecce su e giù valgono come + e −', () => {
    show();
    const key = (name: string) => {
      const event = createEvent.keyDown(button('Inizia'), { key: name });
      fireEvent(button('Inizia'), event);
      return event.defaultPrevented;
    };
    expect(key('ArrowUp')).toBe(true);
    expect(both('.home-minutes')).toEqual(['25', '25']);
    expect(key('ArrowDown')).toBe(true);
    expect(key('ArrowDown')).toBe(true);
    expect(both('.home-minutes')).toEqual(['15', '15']);
    expect(key('ArrowLeft')).toBe(false);
    expect(both('.home-minutes')).toEqual(['15', '15']);
  });

  it('REQ-HOME-05: l’annuncio dice minuti e allenamento proposto', () => {
    show([workout('a', 'core')], { category: 'core' });
    expect(status()).toBe('20 minuti. Nome a');
    press(more);
    expect(status()).toBe('25 minuti. Nome a');
    // Fuori da `Level`: c'è una sola volta.
    expect(screen.getByRole('status').closest('.level')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Home Workout');
  });

  it('REQ-SUG-01: categoria senza allenamenti: lo dice e disattiva Inizia', () => {
    const { onStart, onDetails } = show(WORKOUTS, { category: 'mobilita' });
    expect(both('.home-proposal p')).toEqual([
      'Nessun allenamento in questa categoria.',
      'Nessun allenamento in questa categoria.',
    ]);
    expect(status()).toBe('20 minuti. Nessun allenamento in questa categoria.');
    expect(screen.queryByRole('heading', { level: 2, name: /Nome/ })).toBeNull();
    expect(inMain('.home-stage svg')).toHaveLength(0);
    expect(button('Inizia')).toBeDisabled();
    expect(button('Vedi esercizi')).toBeDisabled();
    expect(button('Tutti gli allenamenti')).toBeEnabled();
    press('Inizia');
    press('Vedi esercizi');
    expect(onStart).not.toHaveBeenCalled();
    expect(onDetails).not.toHaveBeenCalled();
  });

  it('REQ-SUG-01: la categoria cambia proposta e parole', () => {
    show(WORKOUTS, { category: 'cardio' });
    expect(screen.getByRole('heading', { level: 2, name: 'Nome b' })).toBeInTheDocument();
    expect(both('.home-word')).toEqual(['il cardio', 'il cardio']);
  });

  it('REQ-HOME-01: con il catalogo vuoto mostra uno stato vuoto chiaro', () => {
    const { onHistory, onSettings } = show([]);
    expect(screen.getByRole('heading', { name: 'Home Workout' })).toBeInTheDocument();
    expect(
      screen.getByText('Nessun allenamento disponibile. Il catalogo è in costruzione.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Inizia' })).toBeNull();
    press('Storico');
    press('Impostazioni');
    expect(onHistory).toHaveBeenCalledOnce();
    expect(onSettings).toHaveBeenCalledOnce();
  });
});

describe('HomeScreen: figura', () => {
  const paths = (root: ParentNode) =>
    [...root.querySelectorAll('.home-stage path, .home-stage circle')].map((el) => el.outerHTML);
  const expected = (exerciseId: string, seconds: number) => {
    const exercise = catalog[exerciseId]!;
    const { container, unmount } = render(
      <div className="home-stage">
        <BodyFigure
          clip={exercise.animation}
          phase={seconds / cycleSeconds(exercise.secondsPerRep, exercise.animation)}
        />
      </div>,
    );
    const found = paths(container);
    unmount();
    return found;
  };
  const tick = (now: number) => act(() => frames.at(-1)!(now));
  const layers = () => inMain('.level > div').map(paths);

  it('REQ-HOME-04 / REQ-UI-02: si muove, uguale nei due strati, e si ferma allo smontaggio', () => {
    const { unmount } = show([workout('a', 'core', 'squat')]);
    const start = layers();
    expect(start[0]).toEqual(expected('squat', 0));
    tick(5000);
    tick(5700);
    const later = layers();
    expect(later[0]).toEqual(expected('squat', 0.7));
    expect(later[1]).toEqual(later[0]);
    expect(later[0]).not.toEqual(start[0]);
    unmount();
    expect(cancelled).toContain(frames.length);
  });

  it('REQ-NFR-05: con "riduci animazioni" la figura è ferma', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
    }));
    show([workout('a', 'core', 'squat')]);
    expect(frames).toHaveLength(0);
    expect(layers()[0]).toEqual(expected('squat', 0));
  });
});

describe('HomeScreen: trascinamento', () => {
  const HEIGHT = 800;
  const capture = vi.fn();
  function setup(minutes = 20) {
    const spies = show(WORKOUTS, { minutes });
    Object.defineProperty(main(), 'clientHeight', { value: HEIGHT });
    main().setPointerCapture = capture;
    capture.mockClear();
    return spies;
  }
  const finger = { pointerId: 7, isPrimary: true, button: 0 };
  const down = (target: Element, y: number, over = {}) =>
    fireEvent.pointerDown(target, { ...finger, clientY: y, ...over });
  const move = (y: number, over = {}) =>
    fireEvent.pointerMove(main(), { ...finger, clientY: y, ...over });
  const up = (over = {}) => fireEvent.pointerUp(main(), { ...finger, ...over });
  /** Il clic che il browser manda dopo un gesto del puntatore. */
  const click = (target: Element) => fireEvent.click(target, { detail: 1 });
  const dragging = () => main().hasAttribute('data-dragging');

  it('REQ-HOME-05: sotto 8 px è un tocco: il pulsante scatta', () => {
    const { onStart, onChoose } = setup();
    down(button('Inizia'), 500);
    move(493);
    move(507);
    expect(dragging()).toBe(false);
    expect(fill()).toBeCloseTo(levelOf(20), 6);
    up();
    click(button('Inizia'));
    expect(onStart).toHaveBeenCalledOnce();
    expect(onChoose).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
  });

  it.each([492, 508])('REQ-HOME-05: 8 px (%i) è un trascinamento: il pulsante non scatta', (to) => {
    const { onStart } = setup();
    down(button('Inizia'), 500);
    move(to);
    expect(dragging()).toBe(true);
    expect(capture).toHaveBeenCalledExactlyOnceWith(7);
    up();
    click(button('Inizia'));
    expect(onStart).not.toHaveBeenCalled();
    // Il clic successivo, da tastiera (`detail` 0), vale.
    fireEvent.click(button('Inizia'));
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('REQ-HOME-05: dopo un trascinamento vale il tocco nuovo, e il clic da tastiera', () => {
    const { onStart, onList } = setup();
    down(button('Inizia'), 500);
    move(400);
    up();
    fireEvent.click(button('Tutti gli allenamenti'));
    expect(onList).toHaveBeenCalledOnce();
    down(button('Inizia'), 500);
    move(400);
    up();
    down(button('Inizia'), 500);
    up();
    click(button('Inizia'));
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('REQ-HOME-05: il colore segue il dito e al rilascio va al valore scelto', () => {
    const { onChoose } = setup();
    down(main(), 500);
    // 40 px in su: +5% di colore, ancora 20 minuti.
    move(460);
    expect(fill()).toBeCloseTo(levelOf(20) + 0.05, 6);
    expect(onChoose).not.toHaveBeenCalled();
    expect(both('.home-minutes')).toEqual(['20', '20']);
    move(420);
    expect(fill()).toBeCloseTo(levelOf(20) + 0.1, 6);
    expect(both('.home-minutes')).toEqual(['25', '25']);
    expect(onChoose.mock.calls).toEqual([[{ minutes: 25 }]]);
    up();
    expect(dragging()).toBe(false);
    expect(fill()).toBeCloseTo(levelOf(25), 6);
    // Dopo il rilascio il movimento non conta più.
    move(100);
    expect(fill()).toBeCloseTo(levelOf(25), 6);
  });

  it('REQ-HOME-05: dopo la soglia il colore segue il dito anche vicino al punto di partenza', () => {
    setup();
    down(main(), 500);
    move(460);
    move(496);
    expect(fill()).toBeCloseTo(levelOf(20) + 4 / HEIGHT, 6);
  });

  it('REQ-HOME-05: il colore si ferma a 30% e 94%, i minuti a 10 e 30', () => {
    setup();
    down(main(), 500);
    move(-2000);
    expect(fill()).toBeCloseTo(0.94, 6);
    expect(both('.home-minutes')).toEqual(['30', '30']);
    move(3000);
    expect(fill()).toBeCloseTo(0.3, 6);
    expect(both('.home-minutes')).toEqual(['10', '10']);
    up();
    expect(fill()).toBeCloseTo(0.45, 6);
  });

  it('REQ-HOME-05: trascinamento e pulsanti danno lo stesso stato', () => {
    setup();
    press(more);
    const buttons = [both('.home-minutes'), fill(), status()];
    press(less);
    down(main(), 500);
    move(500 - (levelOf(25) - levelOf(20)) * HEIGHT);
    up();
    expect([both('.home-minutes'), fill(), status()]).toEqual(buttons);
  });

  it('REQ-HOME-05: pointercancel chiude il gesto e il colore va al valore', () => {
    setup();
    down(main(), 500);
    move(380);
    fireEvent.pointerCancel(main(), finger);
    expect(dragging()).toBe(false);
    expect(fill()).toBeCloseTo(levelOf(25), 6);
    move(100);
    expect(both('.home-minutes')).toEqual(['25', '25']);
  });

  const second = { isPrimary: false, pointerId: 8 };

  it('REQ-HOME-05 / REQ-NFR-05: il secondo dito annulla il trascinamento: minuti di partenza', () => {
    const { onChoose, onStart } = setup();
    down(button('Inizia'), 500);
    move(300);
    expect(both('.home-minutes')).toEqual(['30', '30']);
    down(main(), 200, second);
    expect(onChoose.mock.calls).toEqual([[{ minutes: 30 }], [{ minutes: 20 }]]);
    expect(both('.home-minutes')).toEqual(['20', '20']);
    expect(dragging()).toBe(false);
    expect(fill()).toBeCloseTo(levelOf(20), 6);
    // Le dita che si muovono ancora non contano.
    move(100);
    move(100, second);
    up();
    click(button('Inizia'));
    expect(onChoose).toHaveBeenCalledTimes(2);
    expect(onStart).not.toHaveBeenCalled();
    // Il gesto nuovo vale.
    down(button('Inizia'), 500);
    up();
    click(button('Inizia'));
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('REQ-HOME-05: il secondo dito su un tocco fermo: niente avvio e niente scelta', () => {
    const { onChoose, onStart } = setup();
    down(button('Inizia'), 500);
    down(main(), 200, second);
    expect(inMain('[data-pressed]')).toEqual([]);
    up();
    click(button('Inizia'));
    expect(onStart).not.toHaveBeenCalled();
    expect(onChoose).not.toHaveBeenCalled();
    // La tastiera vale sempre.
    fireEvent.click(button('Inizia'));
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('REQ-HOME-05: un dito non primario da solo non sceglie', () => {
    const { onChoose } = setup();
    down(main(), 500, second);
    move(100, second);
    expect(onChoose).not.toHaveBeenCalled();
    expect(dragging()).toBe(false);
  });

  it('REQ-HOME-05: un solo dito alla volta, e solo il pulsante principale', () => {
    const { onChoose } = setup();
    down(main(), 500, { isPrimary: false, pointerId: 8 });
    move(100, { pointerId: 8 });
    down(main(), 500, { button: 2 });
    move(100);
    expect(onChoose).not.toHaveBeenCalled();
    down(main(), 500);
    move(100, { pointerId: 8 });
    expect(onChoose).not.toHaveBeenCalled();
    move(420);
    up({ pointerId: 8 });
    expect(dragging()).toBe(true);
    up();
    expect(dragging()).toBe(false);
  });

  it('REQ-UI-02: la pressione si vede nei due strati e finisce col gesto', () => {
    setup();
    const pressed = () => inMain('[data-pressed]').map((el) => el.getAttribute('data-key'));
    for (const [name, key] of [
      ['Storico', 'history'],
      ['Impostazioni', 'settings'],
      [/cambia categoria/, 'category'],
      [less, 'less'],
      [more, 'more'],
      ['Inizia', 'start'],
      ['Vedi esercizi', 'details'],
      ['Tutti gli allenamenti', 'list'],
    ] as const) {
      down(button(name), 500);
      const found = pressed();
      // La barra e i pulsanti hanno il gemello nello strato sopra.
      expect(found.filter((k) => k === key).length).toBeGreaterThanOrEqual(
        key === 'history' || key === 'settings' ? 0 : 2,
      );
      up();
      expect(pressed()).toEqual([]);
    }
    down(button('Inizia'), 500);
    expect(pressed()).toEqual(['start', 'start']);
    move(400);
    expect(pressed()).toEqual([]);
  });
});

describe('HomeScreen: categoria', () => {
  const dialog = () => document.querySelector('dialog')!;
  const word = () => document.querySelector<HTMLElement>('.l-empty .home-word')!;

  it('REQ-SUG-01: la parola apre il pannello, fuori da Level', () => {
    const { onOpenSheet, setOpen } = show();
    press('allenarmi: cambia categoria');
    expect(onOpenSheet).toHaveBeenCalledOnce();
    expect(word()).toHaveAttribute('aria-haspopup', 'dialog');
    // Aperto subito, anche se la rotta non è ancora cambiata.
    expect(dialog().open).toBe(true);
    setOpen(true);
    expect(dialog().showModal).toHaveBeenCalledOnce();
    expect(dialog().closest('main')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Per cosa ti alleni?' })).toBe(dialog());
    expect(
      [...dialog().querySelectorAll('button')].map((b) => [b.textContent, b.ariaPressed]),
    ).toEqual([
      ['Qualsiasi', 'true'],
      ['Full Body', 'false'],
      ['Parte alta', 'false'],
      ['Parte bassa', 'false'],
      ['Core', 'false'],
      ['Cardio', 'false'],
      ['Mobilità', 'false'],
    ]);
  });

  it('REQ-SUG-01: la scelta cambia categoria, chiude e rende il fuoco alla parola', () => {
    const { onChoose, onCloseSheet } = show(WORKOUTS, { categoryOpen: true });
    press('Cardio');
    expect(onChoose).toHaveBeenCalledExactlyOnceWith({ category: 'cardio' });
    expect(dialog().open).toBe(false);
    expect(onCloseSheet).toHaveBeenCalledOnce();
    expect(word()).toHaveFocus();
    expect(both('.home-word')).toEqual(['il cardio', 'il cardio']);
    expect(screen.getByRole('heading', { level: 2, name: 'Nome b' })).toBeInTheDocument();
  });

  it('REQ-SUG-01: lo sfondo chiude, il pannello no', () => {
    const { onCloseSheet, onChoose } = show(WORKOUTS, { categoryOpen: true });
    fireEvent.click(screen.getByRole('heading', { name: 'Per cosa ti alleni?' }));
    expect(dialog().open).toBe(true);
    fireEvent.click(dialog());
    expect(dialog().open).toBe(false);
    expect(onCloseSheet).toHaveBeenCalledOnce();
    expect(onChoose).not.toHaveBeenCalled();
  });

  const finger = { pointerId: 7, isPrimary: true, button: 0 };
  const main = () => document.querySelector('main')!;
  /** Dito o mouse su "Inizia": giù, eventuale spostamento, su, clic con `detail` 1. */
  const tap = (name: string, toY = 500) => {
    fireEvent.pointerDown(button(name), { ...finger, clientY: 500 });
    fireEvent.pointerMove(main(), { ...finger, clientY: toY });
    fireEvent.pointerUp(main(), finger);
    fireEvent.click(button(name), { detail: 1 });
  };

  it.each([
    ['una scelta', () => press('Cardio')],
    ['lo sfondo', () => fireEvent.click(dialog())],
    ['Indietro', (setOpen: (open: boolean) => void) => setOpen(false)],
  ])(
    'REQ-SUG-01 / REQ-UI-02: chiuso con %s, i tocchi sulla Home non valgono per 500 ms',
    (_, shut) => {
      let now = 1000;
      vi.spyOn(performance, 'now').mockImplementation(() => now);
      const { onStart, onChoose, setOpen } = show(WORKOUTS, { categoryOpen: true });
      shut(setOpen);
      onChoose.mockClear();
      for (const at of [1000, 1499]) {
        now = at;
        tap('Inizia');
        // Neanche un trascinamento.
        tap('Inizia', 300);
      }
      expect(onStart).not.toHaveBeenCalled();
      expect(onChoose).not.toHaveBeenCalled();
      // Tastiera e lettore di schermo restano attivi.
      fireEvent.click(button('Inizia'));
      expect(onStart).toHaveBeenCalledOnce();
      now = 1500;
      tap('Inizia');
      expect(onStart).toHaveBeenCalledTimes(2);
    },
  );

  it('REQ-SUG-01: i tocchi non valgono anche prima dell’evento `close`', () => {
    const { onStart } = show(WORKOUTS, { categoryOpen: true });
    // Il browser manda `close` più tardi.
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.open = false;
    });
    press('Cardio');
    tap('Inizia');
    expect(onStart).not.toHaveBeenCalled();
  });

  it('REQ-SUG-01: senza pannello chiuso i tocchi valgono subito', () => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const { onStart } = show();
    tap('Inizia');
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('REQ-SUG-01 / REQ-UI-02: un evento `close` superato dalla riapertura non conta', () => {
    const { onCloseSheet, onStart } = show(WORKOUTS, { categoryOpen: true });
    fireEvent(dialog(), new Event('close'));
    expect(dialog().open).toBe(true);
    expect(onCloseSheet).not.toHaveBeenCalled();
    expect(word()).not.toHaveFocus();
    // Non è una chiusura: la Home non ignora i tocchi.
    tap('Inizia');
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('REQ-HOME-06: chiuso da Indietro (cronologia): non chiede un altro passo indietro', () => {
    const { onCloseSheet, setOpen } = show(WORKOUTS, { categoryOpen: true });
    setOpen(false);
    expect(dialog().open).toBe(false);
    expect(onCloseSheet).not.toHaveBeenCalled();
    expect(word()).toHaveFocus();
  });
});

describe('HomeScreen: livello', () => {
  const dialog = () => document.querySelector('dialog')!;
  const level = () => document.querySelector<HTMLElement>('.l-empty .home-level')!;

  it('REQ-LEV-01: il pulsante apre "Livello generale" nel pannello, con voce di cronologia', () => {
    const { onOpenSheet, setOpen } = show();
    press('Livello: Principiante');
    expect(onOpenSheet).toHaveBeenCalledOnce();
    setOpen(true);
    expect(screen.getByRole('dialog', { name: 'Livello generale' })).toBe(dialog());
    expect(dialog()).toHaveTextContent(
      'Si applica a tutti gli allenamenti. Le varianti che scegli tu hanno la precedenza.',
    );
    expect(
      [...dialog().querySelectorAll('.level-chip')].map((b) => [b.textContent, b.ariaPressed]),
    ).toEqual([
      ['Principiante✓', 'true'],
      ['Intermedio', 'false'],
      ['Avanzato', 'false'],
    ]);
  });

  it.each([
    ['Intermedio', [['intermedio']]],
    ['Avanzato', [['avanzato']]],
    ['Principiante', []],
    ['Chiudi', []],
  ])('REQ-LEV-01: "%s" chiude, rende il fuoco e salva solo un cambio', (name, calls) => {
    const { onLevel, onCloseSheet, setOpen } = show();
    press('Livello: Principiante');
    setOpen(true);
    fireEvent.click(screen.getByRole('button', { name }));
    expect(onLevel.mock.calls).toEqual(calls);
    expect(dialog().open).toBe(false);
    expect(onCloseSheet).toHaveBeenCalledOnce();
    expect(level()).toHaveFocus();
  });

  it('REQ-LEV-01: dopo il livello, la categoria riapre il suo pannello', () => {
    show();
    press('Livello: Principiante');
    fireEvent.click(dialog());
    press('allenarmi: cambia categoria');
    expect(screen.getByRole('dialog', { name: 'Per cosa ti alleni?' })).toBe(dialog());
    expect(screen.queryByRole('button', { name: 'Chiudi' })).toBeNull();
  });

  it('REQ-LEV-01 / REQ-NFR-05: cambiando pannello, il fuoco iniziale va sul contenuto nuovo', () => {
    // Il browser mette il fuoco sul primo comando presente quando si apre il dialogo.
    const focused: (string | null)[] = [];
    vi.mocked(HTMLDialogElement.prototype.showModal).mockImplementation(function (
      this: HTMLDialogElement,
    ) {
      this.open = true;
      const first = this.querySelector('button')!;
      focused.push(first.getAttribute('aria-label') ?? first.textContent);
    });
    show();
    for (const name of [
      'Livello: Principiante',
      'allenarmi: cambia categoria',
      'Livello: Principiante',
    ]) {
      press(name);
      fireEvent.click(dialog());
    }
    expect(focused).toEqual(['Chiudi', 'Qualsiasi', 'Chiudi']);
  });

  it('REQ-LEV-01: senza catalogo il livello si apre lo stesso', () => {
    show([]);
    press('Livello: Principiante');
    expect(screen.getByRole('dialog', { name: 'Livello generale' })).toBe(dialog());
  });

  it('REQ-LEV-01: le barre piene dicono il livello', () => {
    show();
    const bars = () =>
      [...level().querySelectorAll('rect')].map((bar) => bar.getAttribute('opacity'));
    expect(level()).toHaveTextContent('Principiante');
    expect(bars()).toEqual(['1', '0.35', '0.35']);
  });
});

describe('versione nuova (T-933)', () => {
  const props = {
    catalog,
    choices: HOME_CHOICES,
    level: 'principiante',
    sheetOpen: false,
    onChoose: vi.fn(),
    onOpenSheet: vi.fn(),
    onCloseSheet: vi.fn(),
    onLevel: vi.fn(),
    onStart: vi.fn(),
    onDetails: vi.fn(),
    onList: vi.fn(),
    onHistory: vi.fn(),
    onSettings: vi.fn(),
  } as const;
  /** Il contenitore nello strato che riceve i tocchi. */
  const notice = () => document.querySelector('.l-empty .home-update')!;
  const action = () => screen.queryByRole('button', { name: 'Aggiorna' });

  it('REQ-NFR-05 / T-937: al ritorno annuncia una volta una versione già disponibile', async () => {
    vi.useFakeTimers();
    try {
      const view = render(<HomeScreen {...props} workouts={WORKOUTS} update="ready" />);
      const live = document.querySelector('.home-update-announcement')!;
      expect(live).toHaveAttribute('aria-live', 'polite');
      expect(live).toHaveAttribute('aria-atomic', 'true');
      expect(live).toBeEmptyDOMElement();
      expect(action()).toBeVisible();
      await act(() => vi.advanceTimersByTimeAsync(50));
      // La zona resta vuota un momento: senza, il lettore di schermo non annuncia.
      expect(live).toBeEmptyDOMElement();

      const changes = vi.fn();
      const observer = new MutationObserver(changes);
      observer.observe(live, { childList: true, characterData: true, subtree: true });
      try {
        await act(() => vi.advanceTimersByTimeAsync(100));
        expect(live).toHaveTextContent(/^Nuova versione$/);
        expect(changes).toHaveBeenCalledTimes(1);

        view.rerender(<HomeScreen {...props} workouts={WORKOUTS} update="applying" />);
        await act(() => vi.advanceTimersByTimeAsync(100));
        expect(live).toHaveTextContent(/^Nuova versione$/);
        expect(changes).toHaveBeenCalledTimes(1);

        view.rerender(<HomeScreen {...props} workouts={WORKOUTS} update="none" />);
        await act(() => vi.advanceTimersByTimeAsync(100));
        expect(live).toBeEmptyDOMElement();
        changes.mockClear();

        view.rerender(<HomeScreen {...props} workouts={WORKOUTS} update="ready" />);
        await act(() => vi.advanceTimersByTimeAsync(50));
        view.rerender(<HomeScreen {...props} workouts={WORKOUTS} update="none" />);
        await act(() => vi.advanceTimersByTimeAsync(50));
        expect(live).toBeEmptyDOMElement();
        expect(changes).not.toHaveBeenCalled();
      } finally {
        observer.disconnect();
      }
    } finally {
      vi.useRealTimers();
    }
  });

  for (const [name, workouts] of [
    ['con il catalogo', WORKOUTS],
    ['senza allenamenti', []],
  ] as const) {
    it(`REQ-NFR-05: ${name}, la riga compare solo con una versione nuova`, () => {
      const onUpdate = vi.fn();
      const view = render(<HomeScreen {...props} workouts={workouts} onUpdate={onUpdate} />);
      const region = notice();
      expect(region).toBeEmptyDOMElement();
      expect(screen.queryByText('Nuova versione')).toBeNull();
      expect(action()).toBeNull();

      view.rerender(
        <HomeScreen {...props} workouts={workouts} update="ready" onUpdate={onUpdate} />,
      );
      expect(notice()).toBe(region);
      expect(region).toHaveTextContent('Nuova versioneAggiorna');
      expect(action()).toHaveAttribute('aria-disabled', 'false');
      expect(action()).toHaveAttribute('data-key', 'update');
      fireEvent.click(action()!);
      expect(onUpdate).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('dialog')).toBeNull();

      view.rerender(
        <HomeScreen {...props} workouts={workouts} update="applying" onUpdate={onUpdate} />,
      );
      expect(action()).toHaveAttribute('aria-disabled', 'true');
    });
  }
});
