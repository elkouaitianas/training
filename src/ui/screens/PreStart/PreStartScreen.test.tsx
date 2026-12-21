import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Exercise, Workout } from '../../../domain/model/types';
import { catalog } from '../Run/fixtures';
import { PreStartScreen } from './PreStartScreen';

const detailed: Record<string, Exercise> = {
  flessioni: {
    ...catalog.flessioni,
    instructions: ['Mani sotto le spalle', 'Scendi piano'],
    commonErrors: ['Bacino che cede'],
  },
  squat: {
    ...catalog.squat,
    instructions: ['Piedi larghi'],
    commonErrors: ['Talloni sollevati', 'Schiena curva'],
  },
};
const exerciseOf = (id: string) => detailed[id]!;

/** 3 + 4 × (24 + 5 + 40) + 3 × (25 + 5) = 369 s = 6:09. */
const workout: Workout = {
  id: 'w',
  name: 'Mattina',
  description: 'd',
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
const items = () => screen.queryAllByRole('listitem').map((li) => li.textContent);
/** La figura dell'anteprima aperta, come disegno. */
const preview = () => document.querySelector('.pre-preview svg g[fill="none"]')!.innerHTML;
const points = (root: Element) =>
  [...root.querySelectorAll('polyline')].map((p) => p.getAttribute('points'));

describe('PreStartScreen', () => {
  it('REQ-PRE-01: mostra nome, durata, esercizi in ordine e giri', () => {
    mount();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mattina');
    expect(duration()).toBe('6:09');
    expect(screen.getByText('4 giri da 2 esercizi')).toBeInTheDocument();
    const rows = screen.getAllByRole('button', { expanded: false }).map((b) => b.textContent);
    expect(rows).toEqual(['Giri e riposi', 'Flessioni10 volte', 'Squat40 s']);
  });

  it('REQ-PRE-01: la striscia ha un tratto per segmento, lungo quanto dura', () => {
    mount();
    const rects = [...document.querySelectorAll('.pre-strip rect')];
    const shape = rects.slice(0, 6).map((r) => [r.getAttribute('class'), r.getAttribute('width')]);
    expect(shape).toEqual([
      ['pre-strip-countdown', '3000'],
      ['pre-strip-exercise', '24000'],
      ['pre-strip-transition', '5000'],
      ['pre-strip-exercise', '40000'],
      ['pre-strip-rest', '25000'],
      ['pre-strip-transition', '5000'],
    ]);
    expect(document.querySelector('.pre-strip')).toHaveAttribute('viewBox', '0 0 369000 12');
    expect(rects[1]).toHaveAttribute('x', '3000');
    expect(rects[1]).toHaveAttribute('height', '12');
    expect(rects[2]).toHaveAttribute('height', '5');
    expect(rects[1]).toHaveAttribute('y', '0');
    expect(rects[2]).toHaveAttribute('y', '7');
  });

  it('REQ-PRE-01: al singolare e con più blocchi', () => {
    const one = { ...workout.blocks[0]!, rounds: 1, steps: [workout.blocks[0]!.steps[0]!] };
    mount({ source: { ...workout, blocks: [one] } });
    expect(screen.getByText('1 giro da 1 esercizio')).toBeInTheDocument();
    cleanup();
    mount({ source: { ...workout, blocks: [workout.blocks[0]!, one] } });
    expect(screen.getByText('4 + 1 giri da 3 esercizi')).toBeInTheDocument();
  });

  it('REQ-PRE-02: istruzioni, errori e anteprima di ogni esercizio, una riga per volta', () => {
    mount();
    expect(items()).toEqual([]);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();

    press(/Flessioni/);
    expect(button(/Flessioni/)).toHaveAttribute('aria-expanded', 'true');
    expect(items()).toEqual(['Mani sotto le spalle', 'Scendi piano', 'Bacino che cede']);
    expect(screen.getByRole('heading', { name: 'Errori comuni' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Flessioni' })).toBeInTheDocument();

    press(/Squat/);
    expect(button(/Flessioni/)).toHaveAttribute('aria-expanded', 'false');
    expect(items()).toEqual(['Piedi larghi', 'Talloni sollevati', 'Schiena curva']);
    expect(screen.getByRole('img', { name: 'Squat' })).toBeInTheDocument();

    press(/Squat/);
    expect(items()).toEqual([]);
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

  it('REQ-PRE-02: con il movimento ridotto anteprima e miniature restano ferme', () => {
    const still = mount({ reducedMotion: true });
    press(/Squat/);
    expect(frames.size).toBe(0);
    const reduced = points(still.container.querySelectorAll('.pre-thumb')[1]!);
    expect(points(document.querySelector('.pre-preview')!)).toEqual(reduced);
    cleanup();
    const moving = mount();
    // Senza riduzione la miniatura usa una posa a un terzo del ciclo, non la prima.
    expect(points(moving.container.querySelectorAll('.pre-thumb')[1]!)).not.toEqual(reduced);
  });

  it('REQ-PRE-03: ripetizioni e secondi aggiornano subito durata e riga', () => {
    const { onChange } = mount();
    const before = structuredClone(workout);
    press(/Flessioni/);
    press('Ripetizioni: più');
    // Una ripetizione in più: 2,4 s per 4 giri = 9,6 s.
    expect(duration()).toBe('6:19');
    expect(button(/Flessioni/)).toHaveTextContent('11 volte');
    press('Ripetizioni: meno');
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
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    press('Giri e riposi');
    press('Giri: più');
    expect(duration()).toBe('7:48');
    expect(screen.getByText('5 giri da 2 esercizi')).toBeInTheDocument();
    press('Riposo tra giri (s): più');
    expect(duration()).toBe('8:08');
    press('Riposo tra esercizi (s): più');
    // 5 s di riposo sono coperti dalla transizione; a 10 s si aggiungono 5 s per 5 giri.
    expect(duration()).toBe('8:08');
    press('Riposo tra esercizi (s): più');
    expect(duration()).toBe('8:33');
    press('Giri e riposi');
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('REQ-PRE-03: con più blocchi ogni blocco ha i suoi giri', () => {
    const { onChange } = mount({
      source: { ...workout, blocks: [workout.blocks[0]!, workout.blocks[0]!] },
    });
    press('Giri e riposi');
    const second = within(screen.getByRole('group', { name: 'Blocco 2' }));
    fireEvent.click(second.getByRole('button', { name: 'Giri: meno' }));
    expect(onChange.mock.lastCall![0].blocks.map((b) => b.rounds)).toEqual([4, 3]);
    expect(screen.getByText('4 + 3 giri da 4 esercizi')).toBeInTheDocument();
  });

  it('REQ-WK-04: sul limite il pulsante è disattivato', () => {
    mount();
    press('Giri e riposi');
    expect(button('Riposo tra esercizi (s): meno')).toBeDisabled();
    expect(button('Riposo tra esercizi (s): più')).toBeEnabled();
    expect(button('Giri: meno')).toBeEnabled();
    for (let i = 0; i < 16; i++) press('Giri: più');
    expect(button('Giri: più')).toBeDisabled();
    expect(button('Giri: meno')).toBeEnabled();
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
