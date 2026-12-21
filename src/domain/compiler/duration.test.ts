import { compile } from './compile';
import { plannedDurationMs } from './duration';
import type { Catalog, Exercise, Workout } from '../model';

const ex = (id: string, secondsPerRep: number): Exercise => ({
  id,
  name: id,
  spokenName: id,
  description: 'd',
  muscles: ['m'],
  instructions: ['i'],
  commonErrors: ['e'],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep,
  animation: { poses: {}, cycle: [], repsPerCycle: 1, mat: false, focus: [] },
});
const catalog: Catalog = { a: ex('a', 2), b: ex('b', 1.5) };

const base: Pick<Workout, 'id' | 'name' | 'description' | 'categories' | 'level' | 'equipment'> = {
  id: 'w',
  name: 'W',
  description: 'd',
  categories: ['full-body'],
  level: 'principiante',
  equipment: 'nessuna',
};

describe('REQ-WK-05 durata prevista', () => {
  it('timeline vuota: 0', () => {
    expect(plannedDurationMs([])).toBe(0);
  });

  it('esempio 1 (calcolato a mano): 2 giri [a×10, b×10], riposo giri 30, T 5, countdown 3', () => {
    // 3 + 20 + 5 + 15 + (25 + 5) + 20 + 5 + 15 = 113 s
    const w: Workout = {
      ...base,
      countdownSec: 3,
      transitionSec: 5,
      blocks: [
        {
          rounds: 2,
          steps: [
            { kind: 'reps', exerciseId: 'a', reps: 10 },
            { kind: 'reps', exerciseId: 'b', reps: 10 },
          ],
          restBetweenStepsSec: 0,
          restBetweenRoundsSec: 30,
        },
      ],
    };
    expect(plannedDurationMs(compile(w, catalog))).toBe(113000);
  });

  it('esempio 2 (REQ-WK-06): 3 passi da 40 s, riposo tra passi 20 s, countdown 0', () => {
    // 40×3 + 2 × (15 + 5) = 160 s
    const w: Workout = {
      ...base,
      countdownSec: 0,
      transitionSec: 5,
      blocks: [
        {
          rounds: 1,
          steps: [
            { kind: 'time', exerciseId: 'a', seconds: 40 },
            { kind: 'time', exerciseId: 'b', seconds: 40 },
            { kind: 'time', exerciseId: 'a', seconds: 40 },
          ],
          restBetweenStepsSec: 20,
          restBetweenRoundsSec: 0,
        },
      ],
    };
    expect(plannedDurationMs(compile(w, catalog))).toBe(160000);
  });

  it('esempio 3 (REQ-WK-03): due blocchi misti, T 3, countdown 10', () => {
    // countdown 10
    // blocco 0 (2 giri, [a×5=10, time b 6], riposo passi 2, giri 4):
    //   10 + (T3) + 6 + (R4>3: 1+3) + 10 + (3) + 6 = 10+3+6+4+10+3+6 = 42
    // tra blocchi: R=4 → 4 s
    // blocco 1 (1 giro, [b×4=6]): 6
    // totale = 10 + 42 + 4 + 6 = 62 s
    const w: Workout = {
      ...base,
      countdownSec: 10,
      transitionSec: 3,
      blocks: [
        {
          rounds: 2,
          steps: [
            { kind: 'reps', exerciseId: 'a', reps: 5 },
            { kind: 'time', exerciseId: 'b', seconds: 6 },
          ],
          restBetweenStepsSec: 2,
          restBetweenRoundsSec: 4,
        },
        {
          rounds: 1,
          steps: [{ kind: 'reps', exerciseId: 'b', reps: 4 }],
          restBetweenStepsSec: 0,
          restBetweenRoundsSec: 0,
        },
      ],
    };
    expect(plannedDurationMs(compile(w, catalog))).toBe(62000);
  });

  it('è la somma delle durate dei segmenti', () => {
    expect(
      plannedDurationMs([
        {
          kind: 'exercise',
          durationMs: 1234,
          round: 1,
          roundsTotal: 1,
          blockIndex: 0,
          stepIndex: 0,
        },
        { kind: 'rest', durationMs: 4321, round: 1, roundsTotal: 1, blockIndex: 0, stepIndex: 0 },
      ]),
    ).toBe(5555);
  });
});
