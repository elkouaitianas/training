import { act, renderHook } from '@testing-library/react';
import { compile } from '../domain/compiler';
import type { Catalog, Workout } from '../domain/model';
import type { Feedback } from '../feedback';
import type { RunnerDeps } from './runner';
import { useWorkoutRunner } from './useWorkoutRunner';

const catalog: Catalog = {
  plank: {
    id: 'plank',
    name: 'plank',
    spokenName: 'plank',
    description: 'd',
    muscles: ['m'],
    instructions: ['i'],
    commonErrors: ['e'],
    level: 'principiante',
    equipment: 'nessuna',
    secondsPerRep: 2,
    animation: { poses: {}, cycle: [], repsPerCycle: 1, mat: false, focus: [] },
  },
};

const workout = (seconds: number): Workout => ({
  id: 'w',
  name: 'W',
  description: 'd',
  categories: ['full-body'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: 3,
  transitionSec: 5,
  blocks: [
    {
      rounds: 1,
      steps: [{ kind: 'time', exerciseId: 'plank', seconds }],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 0,
    },
  ],
});

function setup() {
  const clock = { now: 1000 };
  const frames = new Map<number, () => void>();
  let nextId = 1;
  const feedback: Feedback = {
    unlock: vi.fn(() => Promise.resolve()),
    handle: vi.fn(),
    stop: vi.fn(),
  };
  const wakeLock = {
    acquire: vi.fn(() => Promise.resolve()),
    release: vi.fn(() => Promise.resolve()),
    active: false,
  };
  const fullscreen = {
    enter: vi.fn(() => Promise.resolve()),
    exit: vi.fn(() => Promise.resolve()),
  };
  const unsubscribe = vi.fn();
  const deps: RunnerDeps = {
    clock: { now: () => clock.now },
    feedback,
    wakeLock,
    fullscreen,
    onVisibilityChange: () => unsubscribe,
    requestFrame: (cb) => {
      const id = nextId++;
      frames.set(id, cb);
      return id;
    },
    cancelFrame: (id) => {
      frames.delete(id);
    },
  };
  const frame = (dt: number): void => {
    clock.now += dt;
    const entry = [...frames.entries()][0];
    if (!entry) return;
    frames.delete(entry[0]);
    entry[1]();
  };
  return { deps, feedback, wakeLock, fullscreen, unsubscribe, frame, frames };
}

describe('useWorkoutRunner', () => {
  it('REQ-RUN-09: snapshot iniziale idle e aggiornamento dopo azioni e frame', () => {
    const t = setup();
    const timeline = compile(workout(10), catalog);
    const { result } = renderHook(() => useWorkoutRunner(timeline, t.deps));
    expect(result.current.snapshot.state.status).toBe('idle');
    act(() => result.current.actions.start());
    expect(result.current.snapshot.state.status).toBe('running');
    act(() => t.frame(500));
    expect(result.current.snapshot.workoutElapsedMs).toBe(500);
    act(() => result.current.actions.pause());
    expect(result.current.snapshot.state.status).toBe('paused');
    act(() => result.current.actions.resume());
    act(() => result.current.actions.skip());
    expect(result.current.snapshot.segment?.kind).toBe('exercise');
    act(() => result.current.actions.restartSegment());
    act(() => result.current.actions.completeReps());
    expect(result.current.snapshot.state.status).toBe('running');
    act(() => result.current.actions.end());
    expect(result.current.snapshot.state.status).toBe('finished');
  });

  it('REQ-RUN-09: le azioni e lo snapshot restano stabili senza cambiamenti', () => {
    const t = setup();
    const timeline = compile(workout(10), catalog);
    const { result, rerender } = renderHook(() => useWorkoutRunner(timeline, t.deps));
    const { snapshot, actions } = result.current;
    rerender();
    expect(result.current.snapshot).toBe(snapshot);
    expect(result.current.actions).toBe(actions);
  });

  it('REQ-RUN-11: dispose allo smontaggio (rilascio, stop, iscrizione tolta)', () => {
    const t = setup();
    const timeline = compile(workout(10), catalog);
    const { result, unmount } = renderHook(() => useWorkoutRunner(timeline, t.deps));
    act(() => result.current.actions.start());
    expect(t.feedback.stop).not.toHaveBeenCalled();
    expect(t.unsubscribe).not.toHaveBeenCalled();
    unmount();
    expect(t.feedback.stop).toHaveBeenCalledTimes(1);
    expect(t.wakeLock.release).toHaveBeenCalledTimes(1);
    expect(t.fullscreen.exit).toHaveBeenCalledTimes(1);
    expect(t.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('REQ-RUN-09: un nuovo timeline crea un nuovo runner e chiude il vecchio', () => {
    const t = setup();
    const first = compile(workout(10), catalog);
    const second = compile(workout(20), catalog);
    const { result, rerender } = renderHook(({ tl }) => useWorkoutRunner(tl, t.deps), {
      initialProps: { tl: first },
    });
    act(() => result.current.actions.start());
    expect(result.current.snapshot.state.timeline).toBe(first);
    rerender({ tl: second });
    expect(t.feedback.stop).toHaveBeenCalledTimes(1);
    expect(result.current.snapshot.state.timeline).toBe(second);
    expect(result.current.snapshot.state.status).toBe('idle');
    act(() => result.current.actions.start());
    expect(result.current.snapshot.state.status).toBe('running');
    expect(result.current.snapshot.state.timeline).toBe(second);
  });

  it('REQ-RUN-09: con un nuovo timeline nessun render usa più il runner vecchio', () => {
    const t = setup();
    const first = compile(workout(10), catalog);
    const second = compile(workout(20), catalog);
    const seen: unknown[] = [];
    const { rerender } = renderHook(
      ({ tl }) => {
        const result = useWorkoutRunner(tl, t.deps);
        seen.push(result.snapshot.state.timeline);
        return result;
      },
      { initialProps: { tl: first } },
    );
    const before = seen.length;
    rerender({ tl: second });
    const after = seen.slice(before);
    expect(after.length).toBeGreaterThan(0);
    for (const timeline of after) expect(timeline).toBe(second);
  });

  it('REQ-RUN-09: in StrictMode il runner attivo non è chiuso', () => {
    const t = setup();
    const timeline = compile(workout(10), catalog);
    const { result, unmount } = renderHook(() => useWorkoutRunner(timeline, t.deps), {
      reactStrictMode: true,
    });
    act(() => result.current.actions.start());
    expect(result.current.snapshot.state.status).toBe('running');
    expect(t.frames.size).toBe(1);
    act(() => t.frame(500));
    expect(result.current.snapshot.workoutElapsedMs).toBe(500);
    unmount();
    expect(t.frames.size).toBe(0);
  });

  it('T-931: gli esercizi contati valgono per il runner e le azioni del Coach lo muovono', () => {
    const t = setup();
    const timeline = compile(
      {
        ...workout(10),
        blocks: [
          {
            rounds: 1,
            steps: [{ kind: 'reps', exerciseId: 'plank', reps: 3 }],
            restBetweenStepsSec: 0,
            restBetweenRoundsSec: 0,
          },
        ],
      },
      catalog,
    );
    const { result } = renderHook(() => useWorkoutRunner(timeline, t.deps, ['plank']), {
      reactStrictMode: true,
    });
    act(() => result.current.actions.start());
    act(() => t.frame(3000));
    expect(result.current.snapshot.state.coach?.phase).toBe('waiting');
    act(() => result.current.actions.coachReady());
    act(() => result.current.actions.coachRep());
    act(() => result.current.actions.coachRep());
    act(() => result.current.actions.coachLost());
    expect(result.current.snapshot.state.coach).toMatchObject({ reps: 2, lost: true });
    act(() => result.current.actions.coachReady());
    act(() => t.frame(5000));
    act(() => result.current.actions.coachStill());
    expect(result.current.snapshot.state.status).toBe('finished');
  });

  it('T-931: "rinuncia" dal hook', () => {
    const t = setup();
    const timeline = compile(
      {
        ...workout(10),
        countdownSec: 0,
        blocks: [
          {
            rounds: 1,
            steps: [{ kind: 'reps', exerciseId: 'plank', reps: 3 }],
            restBetweenStepsSec: 0,
            restBetweenRoundsSec: 0,
          },
        ],
      },
      catalog,
    );
    const { result } = renderHook(() => useWorkoutRunner(timeline, t.deps, ['plank']));
    act(() => result.current.actions.start());
    expect(result.current.snapshot.state.coach?.phase).toBe('waiting');
    act(() => result.current.actions.coachGiveUp());
    expect(result.current.snapshot.state.coach?.phase).toBeNull();
  });
});
