import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Vec2 } from '../domain/model/types';
import { addPolar, solveLimb } from './ik';

const dist = (a: Vec2, b: Vec2): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe('solveLimb', () => {
  it('REQ-ANI-01: bersaglio raggiungibile, ossa di lunghezza esatta e estremità sul bersaglio', async () => {
    await fc.assert(
      fc.property(
        fc.double({ min: 3, max: 57.5, noNaN: true }),
        fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }),
        fc.constantFrom<1 | -1>(1, -1),
        (r, ang, bend) => {
          const root: Vec2 = [3, 7];
          const target: Vec2 = [root[0] + r * Math.cos(ang), root[1] + r * Math.sin(ang)];
          const [joint, end] = solveLimb(root, { ik: target, bend }, 30, 28);
          expect(Math.abs(dist(root, joint) - 30)).toBeLessThan(1e-6);
          expect(Math.abs(dist(joint, end) - 28)).toBeLessThan(1e-6);
          expect(dist(end, target)).toBeLessThan(1e-6);
        },
      ),
    );
  });

  it('REQ-ANI-01: bersaglio troppo lontano, limitato a l1 + l2 con ossa corrette', () => {
    const [joint, end] = solveLimb([0, 0], { ik: [1000, 0], bend: 1 }, 30, 28);
    expect(end[0]).toBeCloseTo(58 - 1e-3, 6);
    expect(end[1]).toBeCloseTo(0, 6);
    expect(dist([0, 0], joint)).toBeCloseTo(30, 6);
    expect(dist(joint, end)).toBeCloseTo(28, 6);
  });

  it('REQ-ANI-01: bersaglio troppo vicino, limitato a |l1 - l2|', () => {
    const [joint, end] = solveLimb([0, 0], { ik: [0.1, 0], bend: 1 }, 30, 28);
    expect(end[0]).toBeCloseTo(2 + 1e-3, 6);
    expect(dist([0, 0], joint)).toBeCloseTo(30, 6);
    expect(dist(joint, end)).toBeCloseTo(28, 6);
  });

  it('REQ-ANI-01: bersaglio coincidente con la radice usa la direzione 0 e la distanza minima', () => {
    const [, end] = solveLimb([5, 5], { ik: [5, 5], bend: 1 }, 30, 28);
    expect(end[0]).toBeCloseTo(5 + 2 + 1e-3, 6);
    expect(end[1]).toBeCloseTo(5, 6);
  });

  it('REQ-ANI-01: bend +1 e -1 specchiano l’articolazione rispetto all’asse radice-bersaglio', () => {
    const root: Vec2 = [0, 0];
    const target: Vec2 = [40, 0];
    const [jp, ep] = solveLimb(root, { ik: target, bend: 1 }, 30, 28);
    const [jm, em] = solveLimb(root, { ik: target, bend: -1 }, 30, 28);
    expect(jp[1]).toBeGreaterThan(1);
    expect(jm[0]).toBeCloseTo(jp[0], 9);
    expect(jm[1]).toBeCloseTo(-jp[1], 9);
    expect(em[0]).toBeCloseTo(ep[0], 9);
    expect(em[1]).toBeCloseTo(ep[1], 9);
  });

  it('REQ-ANI-01: bend è relativo alla direzione del bersaglio (bersaglio verso il basso)', () => {
    const [jp] = solveLimb([0, 0], { ik: [0, -40], bend: 1 }, 30, 28);
    // bend +1 ruota in senso antiorario rispetto alla direzione (verso il basso): articolazione a destra
    expect(jp[0]).toBeGreaterThan(1);
  });

  it('REQ-ANI-01: fk usa angoli assoluti', () => {
    const [joint, end] = solveLimb([10, 20], { fk: [90, 0] }, 30, 28);
    expect(joint[0]).toBeCloseTo(10, 9);
    expect(joint[1]).toBeCloseTo(50, 9);
    expect(end[0]).toBeCloseTo(38, 9);
    expect(end[1]).toBeCloseTo(50, 9);
  });

  it('REQ-ANI-01: fk rispetta la lunghezza delle ossa per qualsiasi angolo', async () => {
    await fc.assert(
      fc.property(
        fc.double({ min: -360, max: 360, noNaN: true }),
        fc.double({ min: -360, max: 360, noNaN: true }),
        (a1, a2) => {
          const [j, e] = solveLimb([0, 0], { fk: [a1, a2] }, 44, 42);
          expect(Math.abs(dist([0, 0], j) - 44)).toBeLessThan(1e-9);
          expect(Math.abs(dist(j, e) - 42)).toBeLessThan(1e-9);
        },
      ),
    );
  });
});

describe('addPolar', () => {
  it('REQ-ANI-01: 0 gradi verso destra, 90 verso l’alto', () => {
    const r = addPolar([1, 1], 10, 0);
    expect(r[0]).toBeCloseTo(11, 9);
    expect(r[1]).toBeCloseTo(1, 9);
    const u = addPolar([1, 1], 10, 90);
    expect(u[0]).toBeCloseTo(1, 9);
    expect(u[1]).toBeCloseTo(11, 9);
  });
});
