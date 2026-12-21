import { describe, expect, it } from 'vitest';
import { frameView } from './bounds';
import type { AnimationClip, Pose } from '../domain/model/types';

// Dati di prova locali.
const pose = (over: Partial<Pose> = {}): Pose => ({
  label: 'P',
  hip: [0, 50],
  torso: 90,
  head: 90,
  armN: { fk: [-90, -90] },
  armF: { fk: [-90, -90] },
  legN: { fk: [-90, -90] },
  legF: { fk: [-90, -90] },
  footN: 0,
  footF: 0,
  ...over,
});

const twoPoseClip = (a: Partial<Pose> = {}, b: Partial<Pose> = {}): AnimationClip => ({
  poses: { a: pose({ label: 'A', ...a }), b: pose({ label: 'B', ...b }) },
  cycle: [
    { pose: 'a', hold: 0.2 },
    { pose: 'b', hold: 0.1 },
  ],
  repsPerCycle: 1,
  mat: false,
  focus: [],
});

describe('frameView', () => {
  const clip = twoPoseClip();

  it('REQ-ANI-01: inquadratura di una figura in piedi con valori calcolati a mano', () => {
    // Tutti gli arti sono fk verso il basso; la testa sta a y = 102 + 19.5 = 121.5.
    // y1 = 121.5 + headR(10.5) = 132; altezza = 132 + 16 = 148; top = -132 - 8 = -140.
    const v = frameView(clip);
    expect(v.y).toBeCloseTo(-140, 9);
    expect(v.height).toBeCloseTo(148, 9);
    // minAspect 1.25: larghezza minima = 148 × 1.25 = 185 (la figura è stretta)
    expect(v.width).toBeCloseTo(185, 9);
  });

  it('REQ-ANI-01: minAspect modifica la larghezza minima', () => {
    expect(frameView(clip, { minAspect: 2 }).width).toBeCloseTo(296, 9);
    expect(frameView(clip, { minAspect: 0.1 }).width).toBeLessThan(185);
  });

  it('REQ-ANI-01: figura larga (supina) non viene allargata e include il margine 24', () => {
    // Gambe a destra: toeN a x = 44 + 42 + 15 = 101 → x1 = 107 (pad 6).
    const wide = twoPoseClip(
      { legN: { fk: [0, 0] }, hip: [0, 10], torso: 180 },
      { legN: { fk: [0, 0] }, hip: [0, 10], torso: 180 },
    );
    const v = frameView(wide, { minAspect: 0.5 });
    // x1 = 107, x0 = min(...) ; larghezza = x1 - x0 + 24
    expect(v.x + v.width).toBeCloseTo(107 + 12, 6);
  });

  it('REQ-ANI-01: più campioni non riducono il riquadro e il riquadro contiene tutto il ciclo', () => {
    const moving = twoPoseClip({ hip: [-50, 50] }, { hip: [50, 80] });
    const coarse = frameView(moving, { samples: 4 });
    const fine = frameView(moving, { samples: 200 });
    expect(fine.width).toBeGreaterThanOrEqual(coarse.width - 1e-9);
    expect(fine.height).toBeGreaterThanOrEqual(coarse.height - 1e-9);
    expect(fine.x + fine.width).toBeGreaterThan(50);
  });

  it('REQ-ANI-01: la posa più alta determina l’altezza', () => {
    const tall = twoPoseClip({ hip: [0, 50] }, { hip: [0, 90] });
    expect(frameView(tall).height).toBeGreaterThan(frameView(clip).height + 39);
    expect(pose().hip[1]).toBe(50);
  });
});
