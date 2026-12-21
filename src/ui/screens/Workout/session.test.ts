import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Workout } from '../../../domain/model/types';
import { catalog, exerciseOf, timeline } from '../Run/fixtures';
import { catalogOf, prefersReducedMotion, timelineOf } from './session';

const workout: Workout = {
  id: 'prova',
  name: 'Prova',
  description: 'Prova',
  categories: ['full-body'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: 3,
  transitionSec: 5,
  blocks: [
    {
      rounds: 5,
      steps: [{ kind: 'reps', exerciseId: 'flessioni', reps: 10 }],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 30,
    },
    {
      rounds: 5,
      steps: [{ kind: 'time', exerciseId: 'squat', seconds: 40 }],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 30,
    },
  ],
};

afterEach(() => vi.unstubAllGlobals());

describe('session', () => {
  it('REQ-PRE-03: il catalogo contiene gli esercizi di tutti i blocchi', () => {
    expect(catalogOf(workout, exerciseOf)).toEqual(catalog);
  });

  it('REQ-WK-05: la timeline è quella di compile', () => {
    const one = { ...workout, blocks: [workout.blocks[0]!] };
    const got = timelineOf(one, exerciseOf);
    expect(got).toHaveLength(1 + 5 + 4 * 2);
    expect(got[0]).toEqual(timeline[0]);
  });

  it.each([true, false])('REQ-PRE-02: riduci animazioni = %s', (matches) => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: matches && query === '(prefers-reduced-motion: reduce)',
    }));
    expect(prefersReducedMotion()).toBe(matches);
  });

  it('REQ-PRE-02: senza matchMedia le animazioni restano attive', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(prefersReducedMotion()).toBe(false);
  });
});
