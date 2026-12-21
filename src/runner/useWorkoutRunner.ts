import { useEffect, useMemo, useReducer, useState, useSyncExternalStore } from 'react';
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

/** Runner già chiusi dall'effetto di pulizia (serve alla riattivazione di StrictMode). */
const closed = new WeakSet<Runner>();

/**
 * Un runner per ogni `timeline`. Le dipendenze `deps` valgono al momento della creazione.
 * In StrictMode la pulizia chiude il runner: alla riattivazione ne nasce uno nuovo.
 */
export function useWorkoutRunner(
  timeline: Timeline,
  deps: RunnerDeps,
): { snapshot: RunnerSnapshot; actions: Actions } {
  const [initialDeps] = useState(deps);
  const [generation, renew] = useReducer((n: number) => n + 1, 0);
  const runner = useMemo(() => {
    void generation; // un nuovo numero crea un nuovo runner
    return createRunner(timeline, initialDeps);
  }, [timeline, initialDeps, generation]);

  useEffect(() => {
    if (closed.has(runner)) renew();
    return () => {
      closed.add(runner);
      runner.dispose();
    };
  }, [runner]);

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
