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
  | 'start'
  | 'pause'
  | 'resume'
  | 'skip'
  | 'restartSegment'
  | 'completeReps'
  | 'end'
  | 'coachReady'
  | 'coachRep'
  | 'coachStill'
  | 'coachLost'
  | 'coachGiveUp'
>;

interface Slot {
  timeline: Timeline;
  runner: Runner;
}

/** Runner già chiusi dall'effetto di pulizia (serve alla riattivazione di StrictMode). */
const closed = new WeakSet<Runner>();

/**
 * Un runner per ogni `timeline`, tenuto in `useState` (non in `useMemo`, la cui cache React può scartare). `deps` e `counted` (esercizi contati dal Coach) valgono al momento della creazione.
 * In StrictMode la pulizia chiude il runner: alla riattivazione ne nasce uno nuovo.
 */
export function useWorkoutRunner(
  timeline: Timeline,
  deps: RunnerDeps,
  counted?: readonly string[],
): { snapshot: RunnerSnapshot; actions: Actions; runner: Runner } {
  const [initialDeps] = useState(deps);
  const [initialCounted] = useState(counted);
  const [slot, setSlot] = useState<Slot>(() => ({
    timeline,
    runner: createRunner(timeline, initialDeps, initialCounted),
  }));
  let current = slot;
  if (slot.timeline !== timeline) {
    // Nuovo timeline: nuovo runner (la pulizia dell'effetto chiude il vecchio).
    current = { timeline, runner: createRunner(timeline, initialDeps, initialCounted) };
    setSlot(current);
  }
  const runner = current.runner;

  useEffect(() => {
    // StrictMode ha chiuso il runner: ne serve uno nuovo.
    if (closed.has(runner)) {
      const next = createRunner(timeline, initialDeps, initialCounted);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSlot({ timeline, runner: next });
    }
    return () => {
      closed.add(runner);
      runner.dispose();
    };
  }, [runner, timeline, initialDeps, initialCounted]);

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
      coachReady: runner.coachReady,
      coachRep: runner.coachRep,
      coachStill: runner.coachStill,
      coachLost: runner.coachLost,
      coachGiveUp: runner.coachGiveUp,
    }),
    [runner],
  );
  return { snapshot, actions, runner };
}
