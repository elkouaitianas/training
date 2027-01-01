import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise, Workout } from '../../../domain/model/types';
import { catalog } from '../Run/fixtures';
import { BodyFigure } from '../../../animation';
import { CATALOG } from '../../../content';
import { PreStartScreen } from './PreStartScreen';

const detailed: Record<string, Exercise> = {
  flessioni: {
    ...catalog.flessioni,
    muscles: ['Petto', 'Core'],
    animation: { ...catalog.flessioni.animation, focus: ['torso'] },
    instructions: ['Mani sotto le spalle', 'Scendi piano'],
    commonErrors: ['Bacino che cede'],
  },
  squat: {
    ...catalog.squat,
    muscles: ['Glutei', 'Core'],
    instructions: ['Piedi larghi'],
    commonErrors: ['Talloni sollevati', 'Schiena curva'],
  },
};
const exerciseOf = (id: string) => detailed[id]!;

/** 3 + 4 × (24 + 5 + 40) + 3 × (25 + 5) = 369 s = 6:09. */
const workout: Workout = {
  id: 'w',
  name: 'Mattina',
  description: 'Spinte e gambe.',
  categories: ['core'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: 3,
  transitionSec: 5,
  blocks: [
    {
      rounds: 4,
      steps: [
        { kind: 'reps', exerciseId: 'flessioni', reps: 10 },
        { kind: 'time', exerciseId: 'squat', seconds: 40 },
      ],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 30,
    },
  ],
};

/** Frame in attesa, per muovere l'anteprima a mano. */
const frames = new Map<number, FrameRequestCallback>();
beforeEach(() => {
  let id = 0;
  frames.clear();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    frames.set(++id, cb);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (n: number) => frames.delete(n));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function frame(now: number) {
  const pending = [...frames.values()];
  frames.clear();
  act(() => pending.forEach((cb) => cb(now)));
}

function mount({ source = workout, reducedMotion = false } = {}) {
  const onChange = vi.fn<(w: Workout) => void>();
  const onStart = vi.fn();
  const onExit = vi.fn();
  function Host() {
    const [value, setValue] = useState(source);
    return (
      <PreStartScreen
        workout={value}
        exerciseOf={exerciseOf}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
        onStart={onStart}
        onExit={onExit}
        reducedMotion={reducedMotion}
      />
    );
  }
  const view = render(<Host />);
  return { ...view, onChange, onStart, onExit };
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.click(button(name));
const duration = () => screen.getByTestId('duration').textContent;
/** Istruzioni ed errori della riga aperta. */
const items = () => [...document.querySelectorAll('.pre-body li')].map((li) => li.textContent);
const heads = () => [...document.querySelectorAll('.pre-head')].map((b) => b.textContent);
/** Il pulsante che riassume giri e riposo e apre le righe. */
const rounds = () => document.querySelector<HTMLButtonElement>('.pre-rounds')!;
const openTiming = () => fireEvent.click(rounds());
/** La figura dell'anteprima aperta, come disegno. */
const preview = () => document.querySelector('.pre-preview svg')!.innerHTML;
const drawing = (clip: Exercise['animation'], props: object) =>
  render(<BodyFigure clip={clip} phase={0} {...props} />).container.querySelector('svg')!.innerHTML;

describe('PreStartScreen', () => {
  it('REQ-PRE-01: mostra nome, durata, esercizi in ordine con quantità, livello e giri', () => {
    mount();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mattina');
    expect(duration()).toBe('6:09');
    expect(rounds()).toHaveTextContent('4 giri, riposo 30 s');
    // Il livello è quello del workout: nelle righe non si ripete.
    expect(heads()).toEqual(['Flessioni 10 volte', 'Squat 40 s']);
    // Con un blocco solo non servono intestazioni di blocco.
    expect(screen.queryByText(/Blocco/)).not.toBeInTheDocument();
  });

  it('REQ-PRE-01 / T-937: mostra solo i secondi compiuti, con minuti senza zero iniziale', () => {
    // 3 s di conto alla rovescia + 2,4 s per ripetizione × 4 = 12,6 s.
    const block = workout.blocks[0]!;
    mount({
      source: {
        ...workout,
        blocks: [
          { ...block, rounds: 1, steps: [{ kind: 'reps', exerciseId: 'flessioni', reps: 4 }] },
        ],
      },
    });
    expect(duration()).toBe('0:12');
  });

  it('REQ-PRE-01: la riga dice il livello solo se è diverso, e "1 volta"', () => {
    const hard: Exercise = { ...detailed.squat!, id: 'difficile', level: 'avanzato' };
    detailed.difficile = hard;
    const block = workout.blocks[0]!;
    mount({
      source: {
        ...workout,
        blocks: [{ ...block, steps: [{ kind: 'reps', exerciseId: 'difficile', reps: 1 }] }],
      },
    });
    expect(heads()).toEqual(['Squat 1 volta, avanzato']);
    cleanup();
    // Diverso è rispetto al livello scelto, non a quello più alto o più basso.
    mount({
      source: {
        ...workout,
        level: 'avanzato',
        blocks: [
          {
            ...block,
            steps: [
              { kind: 'reps', exerciseId: 'difficile', reps: 1 },
              { kind: 'reps', exerciseId: 'squat', reps: 2 },
            ],
          },
        ],
      },
    });
    expect(heads()).toEqual(['Squat 1 volta', 'Squat 2 volte, principiante']);
    delete detailed.difficile;
  });

  it('REQ-PRE-01 / D-101: il confronto è con il livello scelto in alto', () => {
    render(
      <PreStartScreen
        workout={workout}
        exerciseOf={exerciseOf}
        onChange={vi.fn()}
        onStart={vi.fn()}
        onExit={vi.fn()}
        reducedMotion
        personal={{
          catalog: {},
          level: 'intermedio',
          chosen: [],
          onLevel: vi.fn(),
          onChosen: vi.fn(),
          sheetOpen: false,
          onOpenSheet: vi.fn(),
          onCloseSheet: vi.fn(),
        }}
      />,
    );
    expect(heads()).toEqual(['Flessioni 10 volte, principiante', 'Squat 40 s, principiante']);
  });

  it('REQ-PRE-01: al singolare e con più blocchi', () => {
    const one = { ...workout.blocks[0]!, rounds: 1, steps: [workout.blocks[0]!.steps[0]!] };
    mount({ source: { ...workout, blocks: [one] } });
    expect(rounds()).toHaveTextContent(/^1 giro, senza riposo$/);
    cleanup();
    mount({ source: { ...workout, blocks: [workout.blocks[0]!, one] } });
    expect(rounds()).toHaveTextContent(/^4 \+ 1 giri, riposo 30 s$/);
  });

  it('REQ-PRE-01 / D-101: durata, poi livello e giri in una riga, poi subito l’elenco', () => {
    mount();
    const page = document.querySelector('.prestart')!;
    const order = [
      ...page.querySelectorAll('h1, .pre-sum, .pre-row, .pre-list, .pre-about, .pre-facts'),
    ].map((el) => el.className || el.tagName);
    expect(order).toEqual(['H1', 'pre-sum', 'pre-row', 'pre-list', 'pre-about', 'pre-facts']);
    // Nella durata non c'è altro; le righe dei giri sono chiuse.
    expect(document.querySelector('.pre-sum')!.textContent).toBe('6:09');
    expect(screen.queryByRole('group', { name: 'Giri' })).not.toBeInTheDocument();
  });

  it('REQ-PRE-01 / D-101: il riassunto va a capo solo dopo i giri', () => {
    mount();
    expect(rounds().textContent).toBe('4 giri, riposo\u00a030\u00a0s');
  });

  it('REQ-PRE-03 / D-101: il pulsante dei giri apre e chiude le tre righe', () => {
    mount();
    expect(rounds()).toHaveAttribute('aria-expanded', 'false');
    const panel = document.getElementById(rounds().getAttribute('aria-controls')!)!;
    expect(panel).not.toBeVisible();
    expect(screen.queryAllByRole('group')).toHaveLength(0);
    openTiming();
    expect(rounds()).toHaveAttribute('aria-expanded', 'true');
    expect(panel).toBeVisible();
    expect(within(panel).getAllByRole('group')).toHaveLength(3);
    openTiming();
    expect(rounds()).toHaveAttribute('aria-expanded', 'false');
    expect(panel).not.toBeVisible();
  });

  it('REQ-PRE-01: il pannello aperto non toglie alla riga aperta il suo posto in vista', () => {
    const seen: (string | null)[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      seen.push(this.textContent);
    };
    mount();
    openTiming();
    expect(seen).toEqual([]);
    press(/Squat/);
    expect(seen).toEqual(['Squat 40 s']);
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it('REQ-PRE-02 / REQ-ANI-02: istruzioni, errori e anteprima, una riga per volta', () => {
    mount();
    expect(items()).toEqual([]);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();

    press(/Flessioni/);
    expect(button(/Flessioni/)).toHaveAttribute('aria-expanded', 'true');
    expect(items()).toEqual(['Mani sotto le spalle', 'Scendi piano', 'Bacino che cede']);
    expect(screen.getByRole('heading', { name: 'Come si fa' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Errori comuni' })).toBeInTheDocument();
    // La zona accesa c'è solo nella figura della riga aperta.
    expect(document.querySelectorAll('.pre-thumb [data-zone]')).toHaveLength(0);
    expect(document.querySelectorAll('.pre-preview [data-zone]').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('.pre-preview')).toHaveLength(1);
    expect(screen.getByRole('img', { name: 'Flessioni' })).toBeInTheDocument();

    press(/Squat/);
    expect(button(/Flessioni/)).toHaveAttribute('aria-expanded', 'false');
    expect(items()).toEqual(['Piedi larghi', 'Talloni sollevati', 'Schiena curva']);
    expect(screen.getByRole('img', { name: 'Squat' })).toBeInTheDocument();

    press(/Squat/);
    expect(items()).toEqual([]);
  });

  it.each(Object.values(CATALOG.exercises))(
    'REQ-PRE-02: istruzioni, errori e figura di $id',
    (exercise) => {
      const step = { kind: 'reps' as const, exerciseId: exercise.id, reps: 5 };
      render(
        <PreStartScreen
          workout={{ ...workout, blocks: [{ ...workout.blocks[0]!, steps: [step] }] }}
          exerciseOf={() => exercise}
          onChange={vi.fn()}
          onStart={vi.fn()}
          onExit={vi.fn()}
          reducedMotion
        />,
      );
      press(/ 5 volte/);
      expect(items()).toEqual([...exercise.instructions, ...exercise.commonErrors]);
      expect(screen.getByRole('img', { name: exercise.name })).toBeInTheDocument();
    },
  );

  it('REQ-UI-02: la riga aperta porta in vista il suo nome', () => {
    const seen: [string | null, unknown][] = [];
    Element.prototype.scrollIntoView = function (this: Element, options) {
      seen.push([this.textContent, options]);
    };
    mount();
    expect(seen).toEqual([]);
    press(/Flessioni/);
    press(/Squat/);
    expect(seen).toEqual([
      ['Flessioni 10 volte', { block: 'nearest' }],
      ['Squat 40 s', { block: 'nearest' }],
    ]);
    // Una modifica con la riga aperta non sposta la pagina; la chiusura neppure.
    openTiming();
    press('Giri: più');
    press(/Squat/);
    expect(seen).toHaveLength(2);
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it('REQ-NFR-05: la durata ha una sola zona annunciata', () => {
    mount();
    const live = document.querySelectorAll('[aria-live]');
    expect(live).toHaveLength(1);
    expect(live[0]).toBe(screen.getByTestId('duration'));
    expect(live[0]).toHaveAttribute('aria-live', 'polite');
    expect(live[0]).toHaveAttribute('aria-atomic', 'true');
  });

  it('REQ-PRE-02: l’anteprima si muove al ritmo dell’esercizio e si ferma alla chiusura', () => {
    mount();
    expect(frames.size).toBe(0);
    press(/Squat/);
    frame(1000);
    const first = preview();
    // Mezzo ciclo (2,6 s per ripetizione): posa diversa.
    frame(2300);
    expect(preview()).not.toBe(first);
    // Un ciclo intero: di nuovo la prima posa.
    frame(3600);
    expect(preview()).toBe(first);
    press(/Squat/);
    expect(frames.size).toBe(0);
  });

  it('REQ-ANI-04: un ciclo di animazione dura una ripetizione', () => {
    mount();
    press(/Flessioni/);
    frame(1000);
    const first = preview();
    // 2,4 s per ripetizione delle flessioni.
    frame(1000 + 600);
    expect(preview()).not.toBe(first);
    frame(1000 + 2400);
    expect(preview()).toBe(first);
  });

  it('REQ-NFR-05: con il movimento ridotto l’anteprima è ferma sulla prima posa', () => {
    const still = mount({ reducedMotion: true });
    press(/Squat/);
    expect(frames.size).toBe(0);
    const clip = detailed.squat!.animation;
    const shown = preview();
    const thumb = still.container.querySelectorAll('.pre-thumb svg')[1]!.innerHTML;
    cleanup();
    expect(shown).toBe(drawing(clip, { reducedMotion: true }));
    // Le miniature sono ferme a metà movimento, senza zona accesa, anche senza riduzione.
    cleanup();
    expect(thumb).toBe(drawing(clip, { phase: 0.48, hot: false }));
    cleanup();
    const moving = mount();
    expect(moving.container.querySelectorAll('.pre-thumb svg')[1]!.innerHTML).toBe(thumb);
  });

  it('REQ-PRE-03 / T-937: ripetizioni e secondi aggiornano subito durata e riga', () => {
    const { onChange } = mount();
    const before = structuredClone(workout);
    press(/Flessioni/);
    press('Volte: più');
    // Una ripetizione in più: 2,4 s per 4 giri = 9,6 s.
    expect(duration()).toBe('6:18');
    expect(button(/Flessioni/)).toHaveTextContent('11 volte');
    press('Volte: meno');
    expect(duration()).toBe('6:09');

    press(/Squat/);
    press('Secondi: meno');
    expect(duration()).toBe('5:49');
    expect(button(/Squat/)).toHaveTextContent('35 s');
    expect(
      within(screen.getByRole('group', { name: 'Secondi' })).getByRole('status').textContent,
    ).toBe('35');
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(workout).toEqual(before);
  });

  it('REQ-PRE-03: giri e riposi aggiornano subito la durata', () => {
    mount();
    openTiming();
    expect(screen.getAllByRole('group').map((g) => g.getAttribute('aria-label'))).toEqual([
      'Giri',
      'Riposo tra giri, secondi',
      'Riposo tra esercizi, secondi',
    ]);
    press('Giri: più');
    expect(duration()).toBe('7:48');
    expect(rounds()).toHaveTextContent('5 giri, riposo 30 s');
    press('Riposo tra giri, secondi: più');
    expect(rounds()).toHaveTextContent('5 giri, riposo 35 s');
    expect(duration()).toBe('8:08');
    press('Riposo tra esercizi, secondi: più');
    // 5 s di riposo sono coperti dalla transizione; a 10 s si aggiungono 5 s per 5 giri.
    expect(duration()).toBe('8:08');
    press('Riposo tra esercizi, secondi: più');
    expect(duration()).toBe('8:33');
    press('Riposo tra giri, secondi: meno');
    press('Riposo tra esercizi, secondi: meno');
    expect(duration()).toBe('7:48');
    press('Giri: meno');
    expect(duration()).toBe('6:09');
  });

  it('REQ-PRE-03: con più blocchi ogni blocco ha i suoi giri', () => {
    const { onChange } = mount({
      source: { ...workout, blocks: [workout.blocks[0]!, workout.blocks[0]!] },
    });
    openTiming();
    expect(screen.getByRole('heading', { name: 'Blocco 1' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Blocco 2' })).toBeInTheDocument();
    expect(heads()).toHaveLength(4);
    const second = within(screen.getByRole('group', { name: 'Blocco 2' }));
    fireEvent.click(second.getByRole('button', { name: 'Giri: meno' }));
    expect(onChange.mock.lastCall![0].blocks.map((b) => b.rounds)).toEqual([4, 3]);
    expect(rounds()).toHaveTextContent('4 + 3 giri, riposo 30 s');
  });

  it('REQ-WK-04 / REQ-NFR-05: sul limite il pulsante risulta spento e non fa nulla', () => {
    const { onChange } = mount();
    openTiming();
    const off = (name: string) => button(name).getAttribute('aria-disabled');
    expect(off('Riposo tra esercizi, secondi: meno')).toBe('true');
    expect(off('Riposo tra esercizi, secondi: più')).toBe('false');
    expect(off('Giri: meno')).toBe('false');
    // Resta raggiungibile con la tastiera: niente `disabled`.
    expect(button('Riposo tra esercizi, secondi: meno')).toBeEnabled();
    press('Riposo tra esercizi, secondi: meno');
    expect(onChange).not.toHaveBeenCalled();
    for (let i = 0; i < 16; i++) press('Giri: più');
    expect(off('Giri: più')).toBe('true');
    expect(off('Giri: meno')).toBe('false');
    press('Giri: più');
    expect(onChange).toHaveBeenCalledTimes(16);
  });

  it('REQ-PRE-02 / REQ-PRE-03 / REQ-NFR-05: con 2 blocchi riga, volte e nomi restano distinti', () => {
    const { onChange } = mount({
      source: { ...workout, blocks: [workout.blocks[0]!, workout.blocks[0]!] },
    });
    openTiming();
    // I pulsanti dei giri hanno lo stesso nome: li distingue il gruppo "Blocco N".
    for (const name of ['Blocco 1', 'Blocco 2']) {
      const group = within(screen.getByRole('group', { name }));
      expect(group.getByRole('button', { name: 'Giri: meno' })).toBeInTheDocument();
    }
    const rows = () => [...document.querySelectorAll('.pre-head')];
    const expanded = () => rows().map((row) => row.getAttribute('aria-expanded'));

    fireEvent.click(rows()[2]!);
    expect(expanded()).toEqual(['false', 'false', 'true', 'false']);
    press('Volte: più');
    const reps = () =>
      onChange.mock.lastCall![0].blocks.map((block) =>
        block.steps.map((step) => (step.kind === 'reps' ? step.reps : step.seconds)),
      );
    expect(reps()).toEqual([
      [10, 40],
      [11, 40],
    ]);

    fireEvent.click(rows()[3]!);
    expect(expanded()).toEqual(['false', 'false', 'false', 'true']);
    press('Secondi: più');
    expect(reps()).toEqual([
      [10, 40],
      [11, 45],
    ]);
  });

  it('REQ-PRE-04: "Inizia" avvia e "Indietro" esce', () => {
    const { onStart, onExit, onChange } = mount();
    press('Inizia');
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onExit).not.toHaveBeenCalled();
    press('Indietro');
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('REQ-HOME-04 / REQ-WK-01: nei dettagli i dati che la scheda non mostra', () => {
  const about = () =>
    ['.pre-about', '.pre-facts'].map((name) => document.querySelector(name)!.textContent);

  it('descrizione, muscoli senza doppioni, attrezzatura', () => {
    mount();
    expect(about()).toEqual([
      'Spinte e gambe.',
      'Muscoli: petto, core, glutei. Senza attrezzatura.',
    ]);
  });

  it('con tappetino, e i muscoli di tutti i blocchi', () => {
    const [block] = workout.blocks;
    mount({
      source: {
        ...workout,
        equipment: 'tappetino',
        blocks: [
          { ...block!, steps: [block!.steps[1]!] },
          { ...block!, steps: [block!.steps[0]!] },
        ],
      },
    });
    expect(about()[1]).toBe('Muscoli: glutei, core, petto. Con tappetino.');
  });
});
