import { describe, expect, it } from 'vitest';
import type { AnimationClip, Pose } from '../domain/model/types';
import { cycleSeconds, lerpPose, poseAt, skeleton } from './pose';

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

describe('lerpPose', () => {
  const a = pose({ label: 'A', hip: [0, 10], torso: 0, head: 10, footN: 0, footF: 4 });
  const b = pose({ label: 'B', hip: [10, 30], torso: 100, head: 20, footN: 10, footF: 8 });

  it('REQ-ANI-01: t = 0 e t = 1 restituiscono gli estremi', () => {
    expect(lerpPose(a, b, 0)).toEqual(a);
    expect(lerpPose(a, b, 1)).toEqual(b);
  });

  it('REQ-ANI-01: t = 0.25 interpola linearmente ogni campo', () => {
    const p = lerpPose(a, b, 0.25);
    expect(p.hip).toEqual([2.5, 15]);
    expect(p.torso).toBeCloseTo(25, 9);
    expect(p.head).toBeCloseTo(12.5, 9);
    expect(p.footN).toBeCloseTo(2.5, 9);
    expect(p.footF).toBeCloseTo(5, 9);
    expect(p.label).toBe('A');
    expect(lerpPose(a, b, 0.75).label).toBe('B');
    expect(lerpPose(a, b, 0.45).label).toBe('A');
    expect(lerpPose(a, b, 0.55).label).toBe('B');
  });

  it('REQ-ANI-01: ik interpola il bersaglio e mantiene il bend della prima posa', () => {
    const p = lerpPose(
      pose({ armN: { ik: [0, 0], bend: -1 } }),
      pose({ armN: { ik: [10, 20], bend: 1 } }),
      0.5,
    );
    expect(p.armN).toEqual({ ik: [5, 10], bend: -1 });
  });

  it('REQ-ANI-01: fk interpola gli angoli', () => {
    const p = lerpPose(pose({ legN: { fk: [0, 10] } }), pose({ legN: { fk: [90, 30] } }), 0.5);
    expect(p.legN).toEqual({ fk: [45, 20] });
  });

  it('REQ-ANI-01: arc solleva a metà traiettoria come max(arcA, arcB) × sin(πt)', () => {
    const lo = pose({ legN: { ik: [0, 0], bend: 1, arc: 10 } });
    const hi = pose({ legN: { ik: [0, 0], bend: 1, arc: 24 } });
    const at = (t: number, x: Pose, y: Pose): number => {
      const l = lerpPose(x, y, t).legN;
      if (!('ik' in l)) throw new Error('atteso ik');
      return l.ik[1];
    };
    expect(at(0.5, lo, hi)).toBeCloseTo(24, 9);
    expect(at(0.25, lo, hi)).toBeCloseTo(24 * Math.sin(Math.PI / 4), 9);
    expect(at(0, lo, hi)).toBeCloseTo(0, 9);
    expect(at(1, lo, hi)).toBeCloseTo(0, 9);
    // arc assente = 0
    const none = pose({ legN: { ik: [0, 0], bend: 1 } });
    expect(at(0.5, none, none)).toBe(0);
    expect(at(0.5, none, hi)).toBeCloseTo(24, 9);
  });

  it('REQ-ANI-01: mescolare ik e fk in un arto è un errore', () => {
    const ik = pose({ armN: { ik: [0, 0], bend: 1 } });
    const fk = pose({ armN: { fk: [0, 0] } });
    expect(() => lerpPose(ik, fk, 0.5)).toThrow();
    expect(() => lerpPose(fk, ik, 0.5)).toThrow();
  });
});

describe('skeleton', () => {
  it('REQ-ANI-01: punti chiave di una posa semplice', () => {
    const s = skeleton(pose({ hip: [0, 50], torso: 90, head: 90, footN: 0, footF: 180 }));
    expect(s.hip).toEqual([0, 50]);
    expect(s.shoulder[0]).toBeCloseTo(0, 9);
    expect(s.shoulder[1]).toBeCloseTo(102, 9);
    expect(s.headC[1]).toBeCloseTo(102 + 9 + 10.5, 9);
    expect(s.elbowN[1]).toBeCloseTo(102 - 30, 9);
    expect(s.wristN[1]).toBeCloseTo(102 - 58, 9);
    expect(s.kneeN[1]).toBeCloseTo(50 - 44, 9);
    expect(s.ankleN[1]).toBeCloseTo(50 - 86, 9);
    expect(s.toeN[0]).toBeCloseTo(15, 9);
    expect(s.toeF[0]).toBeCloseTo(-15, 9);
  });
});

describe('poseAt', () => {
  const clip = twoPoseClip({ hip: [0, 0] }, { hip: [100, 0] });

  it('REQ-ANI-01: u = 0 restituisce la prima posa e la sua etichetta', () => {
    const r = poseAt(clip, 0);
    expect(r.pose).toEqual(clip.poses['a']);
    expect(r.label).toBe('A');
  });

  it('REQ-ANI-01: hold rispettato (posa ferma durante la pausa)', () => {
    // slot 0.5; hold 0.2 della prima metà → fino a u = 0.1
    expect(poseAt(clip, 0.099).pose.hip[0]).toBe(0);
    expect(poseAt(clip, 0.1).pose.hip[0]).toBe(0);
    expect(poseAt(clip, 0.11).pose.hip[0]).toBeGreaterThan(0);
    // seconda metà: hold 0.1 → fermo su b fino a u = 0.55
    expect(poseAt(clip, 0.5).pose.hip[0]).toBeCloseTo(100, 9);
    expect(poseAt(clip, 0.54).pose.hip[0]).toBeCloseTo(100, 9);
    expect(poseAt(clip, 0.56).pose.hip[0]).toBeLessThan(100);
  });

  it('REQ-ANI-01: easing sinusoidale (a metà corsa 50%, a un quarto meno di 25%)', () => {
    // fine hold a 0.1, fine corsa a 0.5: metà corsa a u = 0.3
    expect(poseAt(clip, 0.3).pose.hip[0]).toBeCloseTo(50, 9);
    // un quarto di corsa a u = 0.2: ease(0.25) = 0.5 - 0.5cos(π/4)
    expect(poseAt(clip, 0.2).pose.hip[0]).toBeCloseTo(100 * (0.5 - 0.5 * Math.cos(Math.PI / 4)), 9);
  });

  it('REQ-ANI-01: ritorno alla prima posa a fine ciclo', () => {
    expect(poseAt(clip, 0.999999).pose.hip[0]).toBeCloseTo(0, 3);
  });

  it('REQ-ANI-01: u ≥ 1 e u < 0 sono normalizzati modulo 1', () => {
    for (const u of [0.13, 0.29, 0.7, 0.5]) {
      const base = poseAt(clip, u);
      for (const k of [-2, -1, 1, 3]) {
        const r = poseAt(clip, u + k);
        expect(r.pose.hip[0]).toBeCloseTo(base.pose.hip[0], 6);
        expect(r.label).toBe(base.label);
      }
    }
    expect(poseAt(clip, 1).label).toBe('A');
    expect(poseAt(clip, -0.25).pose.hip[0]).toBeCloseTo(poseAt(clip, 0.75).pose.hip[0], 9);
  });

  it('REQ-ANI-01: etichetta cambia a metà transizione', () => {
    expect(poseAt(clip, 0.05).label).toBe('A');
    expect(poseAt(clip, 0.29).label).toBe('A');
    expect(poseAt(clip, 0.31).label).toBe('B');
    expect(poseAt(clip, 0.5).label).toBe('B');
    expect(poseAt(clip, 0.76).label).toBe('B');
    expect(poseAt(clip, 0.8).label).toBe('A');
  });

  it('REQ-ANI-01: ciclo con una sola posa resta ferma', () => {
    const one: AnimationClip = { ...twoPoseClip(), cycle: [{ pose: 'a', hold: 0.5 }] };
    expect(poseAt(one, 0.7).pose).toEqual(one.poses['a']);
  });

  it('REQ-ANI-01: ciclo vuoto o posa mancante sono errori', () => {
    expect(() => poseAt({ ...clip, cycle: [] }, 0)).toThrow();
    expect(() => poseAt({ ...clip, cycle: [{ pose: 'zzz', hold: 0 }] }, 0)).toThrow();
  });
});

describe('cycleSeconds', () => {
  it('REQ-ANI-04: secondsPerRep × repsPerCycle per 1 e 2 ripetizioni', () => {
    const c1: AnimationClip = { ...twoPoseClip(), repsPerCycle: 1 };
    const c2: AnimationClip = { ...twoPoseClip(), repsPerCycle: 2 };
    expect(cycleSeconds(2.6, c1)).toBeCloseTo(2.6, 12);
    expect(cycleSeconds(0.9, c2)).toBeCloseTo(1.8, 12);
    expect(cycleSeconds(3, c2)).toBe(6);
  });
});

describe('campi facoltativi del movimento (REQ-ANI-01)', () => {
  const wrist = (p: Pose): readonly [number, number] => {
    if (!('ik' in p.armN)) throw new Error('atteso ik');
    return p.armN.ik;
  };
  const arm = (x: number, extra: { arc?: number; arcX?: number } = {}): Partial<Pose> => ({
    armN: { ik: [x, 0], bend: 1, ...extra },
    armF: { ik: [x, 0], bend: 1 },
  });

  it('REQ-ANI-01: arcX spinge il bersaglio in avanti, max(A, B) × sin(πt)', () => {
    const lo = pose(arm(0, { arcX: 10 }));
    const hi = pose(arm(100, { arcX: 24 }));
    for (const [a, b] of [
      [lo, hi],
      [hi, lo],
    ] as const) {
      expect(wrist(lerpPose(a, b, 0.5))[0]).toBeCloseTo(74, 9);
      expect(wrist(lerpPose(a, b, 0.5))[1]).toBe(0);
    }
    expect(wrist(lerpPose(lo, hi, 0.25))[0]).toBeCloseTo(25 + 24 * Math.SQRT1_2, 9);
    expect(wrist(lerpPose(lo, pose(arm(100)), 0.5))[0]).toBeCloseTo(60, 9);
    expect(wrist(lerpPose(pose(arm(0)), pose(arm(100)), 0.25))[0]).toBe(25);
  });

  it('REQ-ANI-01: spine si interpola da 0 e resta assente se nessuna posa lo ha', () => {
    const a = pose({ spine: 12 });
    const b = pose();
    expect(lerpPose(a, b, 0.25).spine).toBe(9);
    expect(lerpPose(b, a, 0.25).spine).toBe(3);
    expect(lerpPose(a, pose({ spine: -4 }), 0.5).spine).toBe(4);
    expect('spine' in lerpPose(b, b, 0.5)).toBe(false);
  });

  it('REQ-ANI-01: moves muove un arto solo nel suo tratto, con partenza e arrivo dolci', () => {
    const a = pose(arm(0, { arc: 8 }));
    const b = pose(arm(100, { arc: 8 }));
    const x = (t: number) => wrist(lerpPose(a, b, t, { armN: [0.2, 0.6] }))[0];
    expect([x(0), x(0.2), x(0.6), x(1)]).toEqual([0, 0, 100, 100]);
    expect(x(0.4)).toBeCloseTo(50, 9);
    expect(x(0.3)).toBeCloseTo(50 - 50 * Math.SQRT1_2, 9);
    expect(wrist(lerpPose(a, b, 0.4, { armN: [0.2, 0.6] }))[1]).toBeCloseTo(8, 9);
    expect(wrist(lerpPose(a, b, 0.8, { armN: [0.2, 0.6] }))[1]).toBeCloseTo(0, 9);
    // L'altro arto segue il passo intero.
    const other = lerpPose(a, b, 0.25, { armN: [0.5, 1] }).armF;
    expect(other).toEqual({ ik: [25, 0], bend: 1 });
  });

  it.each([
    ['in', 1 - Math.cos(Math.PI / 4)],
    ['out', Math.sin(Math.PI / 4)],
    [undefined, 0.5],
  ] as const)('REQ-ANI-01: ease %s a metà passo, anche con moves', (mode, t) => {
    const base = twoPoseClip(arm(0), arm(100));
    const clip: AnimationClip = {
      ...base,
      cycle: [
        { pose: 'a', hold: 0.2, ...(mode && { ease: mode }) },
        { pose: 'b', hold: 0 },
      ],
    };
    // Metà della corsa del primo passo.
    expect(wrist(poseAt(clip, 0.3).pose)[0]).toBeCloseTo(100 * t, 9);
    const moved: AnimationClip = {
      ...clip,
      cycle: [{ ...clip.cycle[0]!, moves: { armN: [0, t] } }, clip.cycle[1]!],
    };
    expect(wrist(poseAt(moved, 0.3).pose)[0]).toBeCloseTo(100, 6);
  });
});
