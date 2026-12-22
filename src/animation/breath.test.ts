import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { breathAt } from './breath';

const ms = fc.integer({ min: 0, max: 3_600_000 });

describe('REQ-RUN-07 breathAt: 4 s inspira, 4 s espira', () => {
  it.each([
    [0, 'Inspira', 0],
    [2000, 'Inspira', 0.5],
    [3999, 'Inspira', 1],
    [4000, 'Espira', 1],
    [6000, 'Espira', 0.5],
    [7999, 'Espira', 0],
    [8000, 'Inspira', 0],
    [-1, 'Espira', 0],
  ] as const)('REQ-RUN-07 a %i ms: %s, scala %f', (t, word, scale) => {
    const b = breathAt(t);
    expect(b.word).toBe(word);
    expect(b.scale).toBeCloseTo(scale, 5);
  });

  it('REQ-RUN-07 la curva è quella del prototipo (easing seno)', () => {
    expect(breathAt(1000).scale).toBeCloseTo(0.5 - 0.5 * Math.cos(Math.PI / 4), 10);
    expect(breathAt(5000).scale).toBeCloseTo(0.5 - 0.5 * Math.cos((Math.PI * 3) / 4), 10);
  });

  it('REQ-RUN-07 il ciclo dura 8 s e la scala resta in 0..1', async () => {
    await fc.assert(
      fc.property(ms, (t) => {
        const a = breathAt(t);
        const b = breathAt(t + 8000);
        expect(b.word).toBe(a.word);
        expect(b.scale).toBeCloseTo(a.scale, 8);
        expect(a.word).toBe(t % 8000 < 4000 ? 'Inspira' : 'Espira');
        expect(a.scale).toBeGreaterThanOrEqual(0);
        expect(a.scale).toBeLessThanOrEqual(1);
      }),
    );
  });

  it('REQ-RUN-07 la scala cresce in inspira e cala in espira', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: 0, max: 3998 }),
        (cycle, t) => {
          const start = cycle * 8000;
          expect(breathAt(start + t + 1).scale).toBeGreaterThan(breathAt(start + t).scale);
          expect(breathAt(start + 4000 + t + 1).scale).toBeLessThan(
            breathAt(start + 4000 + t).scale,
          );
        },
      ),
    );
  });

  it('REQ-RUN-07 la scala è continua, anche ai confini tra le fasi', async () => {
    await fc.assert(
      fc.property(ms, (t) => {
        expect(Math.abs(breathAt(t + 1).scale - breathAt(t).scale)).toBeLessThan(0.0005);
      }),
    );
  });
});
