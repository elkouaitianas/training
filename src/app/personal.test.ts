import { describe, expect, it } from 'vitest';
import { CATALOG, personalWorkouts, withTiming, workoutsAt } from '../content';
import { compile, plannedDurationMs } from '../domain/compiler';
import { LEVELS } from '../domain/model';
import { suggest } from '../domain/suggest';

const catalog = CATALOG.exercises;
const ids = (workouts: ReturnType<typeof personalWorkouts>) =>
  workouts.map((w) => w.blocks.flatMap((b) => b.steps.map((s) => s.exerciseId)));

describe('personalWorkouts', () => {
  it.each(LEVELS)('REQ-LEV-01: senza scelte dà i 12 allenamenti di %s, invariati', (level) => {
    expect(personalWorkouts({ level, chosen: [] }, catalog)).toEqual(workoutsAt(level));
  });

  it('REQ-LEV-02: una scelta vale in ogni allenamento della scala, a ogni livello', () => {
    for (const level of LEVELS) {
      const all = ids(personalWorkouts({ level, chosen: ['squat-con-salto'] }, catalog)).flat();
      expect(all).toContain('squat-con-salto');
      expect(all).not.toContain('squat');
      expect(all).not.toContain('squat-del-gambero');
    }
  });

  it.each(LEVELS)('REQ-SUG-01: a %s la durata proposta è quella della sessione', (level) => {
    for (const chosen of [[], ['squat-del-gambero']]) {
      const workouts = personalWorkouts({ level, chosen }, catalog);
      for (const minutes of [10, 15, 20, 25, 30]) {
        const proposal = suggest(minutes, workouts, catalog)!;
        expect(plannedDurationMs(compile(proposal.workout, catalog))).toBe(proposal.plannedMs);
        // Ricalcolato come fanno i dettagli: stessa durata.
        const found = workouts.find((w) => w.id === proposal.workout.id)!;
        expect(withTiming(found, proposal.workout)).toEqual(proposal.workout);
      }
    }
  });

  it('REQ-PRE-03: withTiming tiene giri e riposi ed esercizi del calcolo', () => {
    const [computed] = personalWorkouts({ level: 'intermedio', chosen: [] }, catalog);
    const [base] = personalWorkouts({ level: 'principiante', chosen: [] }, catalog);
    const timing = {
      ...base!,
      blocks: base!.blocks.map((b) => ({
        ...b,
        rounds: 9,
        restBetweenRoundsSec: 55,
        restBetweenStepsSec: 25,
      })),
    };
    expect(withTiming(computed!, timing).blocks).toEqual([
      { ...timing.blocks[0]!, steps: computed!.blocks[0]!.steps },
    ]);
  });
});
