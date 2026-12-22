import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Feedback } from '../../../feedback';
import type { HistoryRepo } from '../../../storage';
import { exerciseOf, timeline } from '../Run/fixtures';
import type { Workout } from '../../../domain/model/types';
import { PreStartFlow } from './PreStartFlow';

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
      steps: [{ kind: 'time', exerciseId: timeline[0]!.exerciseId!, seconds: 20 }],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 30,
    },
  ],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function mount({ strict = false } = {}) {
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
  const onExit = vi.fn();
  const flow = (
    <PreStartFlow
      workout={workout}
      exerciseOf={exerciseOf}
      history={history}
      feedback={feedback}
      onExit={onExit}
    />
  );
  render(strict ? <StrictMode>{flow}</StrictMode> : flow);
  await act(async () => {});
  return { feedback, history, onExit };
}

const press = async (name: string | RegExp) => {
  fireEvent.click(screen.getByRole('button', { name }));
  await act(async () => {});
};
const count = () => document.querySelector('.run-countdown .run-count')?.textContent;

describe('PreStartFlow', () => {
  it('REQ-PRE-04: prima di "Inizia" non parte nulla', async () => {
    const { feedback, history } = await mount();
    expect(screen.getByRole('heading', { name: 'Mattina' })).toBeInTheDocument();
    expect(feedback.unlock).not.toHaveBeenCalled();
    expect(history.add).not.toHaveBeenCalled();
  });

  it('REQ-PRE-04: l’avvio avviene dentro il tocco su "Inizia"', async () => {
    const { feedback } = await mount();
    // Senza `act`: conta solo ciò che React esegue durante l'evento stesso.
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
    screen.getByRole('button', { name: 'Inizia' }).click();
    expect(feedback.unlock).toHaveBeenCalledTimes(1);
  });

  it('REQ-PRE-04: dopo "Inizia" si vede il 3-2-1', async () => {
    await mount();
    await press('Inizia');
    expect(count()).toBe('3');
    expect(screen.queryByRole('heading', { name: 'Mattina' })).not.toBeInTheDocument();
  });

  it('REQ-PRE-04: il 3-2-1 parte anche in StrictMode', async () => {
    await mount({ strict: true });
    await press('Inizia');
    expect(count()).toBe('3');
  });

  it('REQ-PRE-03 / REQ-PRE-04: parte la copia modificata, l’originale resta', async () => {
    const before = structuredClone(workout);
    const { feedback } = await mount();
    await press('Giri e riposi');
    await press('Giri: più');
    await press('Inizia');
    const events = vi.mocked(feedback.handle).mock.calls.flatMap(([list]) => list);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'SEGMENT_STARTED',
        segment: expect.objectContaining({ kind: 'countdown', roundsTotal: 3 }),
      }),
    );
    expect(workout).toEqual(before);
  });

  it('REQ-PRE-04: "Indietro" esce senza avviare', async () => {
    const { onExit, feedback } = await mount();
    await press('Indietro');
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(feedback.unlock).not.toHaveBeenCalled();
  });

  it('REQ-PRE-02: con il movimento ridotto del sistema l’anteprima è ferma', async () => {
    const request = vi.fn(() => 1);
    vi.stubGlobal('requestAnimationFrame', request);
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
    }));
    await mount();
    await press(/20 s/);
    expect(screen.getByRole('img')).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });

  it('REQ-HOME-01: con `direct` parte subito, senza i dettagli', async () => {
    const feedback = { unlock: vi.fn(() => Promise.resolve()), handle: vi.fn(), stop: vi.fn() };
    render(
      <PreStartFlow
        workout={workout}
        exerciseOf={exerciseOf}
        history={{ add: () => Promise.resolve(1), finish: vi.fn(), list: vi.fn() }}
        feedback={feedback}
        onExit={vi.fn()}
        direct
      />,
    );
    await act(async () => {});
    expect(count()).toBe('3');
    expect(feedback.unlock).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('heading', { name: 'Mattina' })).not.toBeInTheDocument();
  });

  it('REQ-RUN-09: avvisa l’avvio nel tocco e consegna il tasto Indietro', async () => {
    const onStart = vi.fn();
    const backRef: { current: (() => boolean) | null } = { current: null };
    render(
      <PreStartFlow
        workout={workout}
        exerciseOf={exerciseOf}
        history={{ add: () => Promise.resolve(1), finish: vi.fn(), list: vi.fn() }}
        feedback={{ unlock: () => Promise.resolve(), handle: vi.fn(), stop: vi.fn() }}
        onExit={vi.fn()}
        onStart={onStart}
        backRef={backRef}
      />,
    );
    expect(onStart).not.toHaveBeenCalled();
    expect(backRef.current).toBeNull();
    await press('Inizia');
    expect(onStart).toHaveBeenCalledTimes(1);
    await act(async () => {
      expect(backRef.current!()).toBe(true);
    });
    expect(screen.getByRole('heading', { name: 'In pausa' })).toBeInTheDocument();
  });
});
