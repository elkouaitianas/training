import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  createRunner,
  type Runner,
  type RunnerDeps,
  type RunnerSnapshot,
  type Timeline,
} from './runner';

type Actions = Pick<
  Runner,
  'start' | 'pause' | 'resume' | 'skip' | 'restartSegment' | 'completeReps' | 'end'
>;

interface Slot {
  timeline: Timeline;
  runner: Runner;
}

/** Runner già chiusi dall'effetto di pulizia (serve alla riattivazione di StrictMode). */
const closed = new WeakSet<Runner>();

/**
 * Un runner per ogni `timeline`, tenuto in `useState` (non in `useMemo`, la cui cache React può scartare). Le dipendenze `deps` valgono al momento della creazione.
 * In StrictMode la pulizia chiude il runner: alla riattivazione ne nasce uno nuovo.
 */
export function useWorkoutRunner(
  timeline: Timeline,
  deps: RunnerDeps,
): { snapshot: RunnerSnapshot; actions: Actions } {
  const [initialDeps] = useState(deps);
  const [slot, setSlot] = useState<Slot>(() => ({
    timeline,
    runner: createRunner(timeline, initialDeps),
  }));
  let current = slot;
  if (slot.timeline !== timeline) {
    // Nuovo timeline: nuovo runner (la pulizia dell'effetto chiude il vecchio).
    current = { timeline, runner: createRunner(timeline, initialDeps) };
    setSlot(current);
  }
  const runner = current.runner;

  useEffect(() => {
    // StrictMode ha chiuso il runner: ne serve uno nuovo.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (closed.has(runner)) setSlot({ timeline, runner: createRunner(timeline, initialDeps) });
    return () => {
      closed.add(runner);
      runner.dispose();
    };
  }, [runner, timeline, initialDeps]);

  const snapshot = useSyncExternalStore(runner.subscribe, runner.getSnapshot);
  const actions = useMemo<Actions>(
    () => ({
      start: runner.start,
      pause: runner.pause,
      resume: runner.resume,
      skip: runner.skip,
      restartSegment: runner.restartSegment,
      completeReps: runner.completeReps,
      end: runner.end,
    }),
    [runner],
  );
  return { snapshot, actions };
}
