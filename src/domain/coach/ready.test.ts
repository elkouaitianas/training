import { describe, expect, it } from 'vitest';
import type { Frame, Point } from './pose';
import { createReady, STILL_TEXT, type ReadyId } from './ready';

const SIZE = { w: 1000, h: 1000 };
const TORSO = 200;

/** Coppie sinistra e destra, in pixel. */
function person(rows: Record<number, readonly [number, number]>): Point[] {
  const points: Point[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, v: 0.9 }));
  for (const [i, [x, y]] of Object.entries(rows)) {
    for (const side of [0, 1]) points[Number(i) + side] = { x: x / 1000, y: y / 1000, v: 0.9 };
  }
  return points;
}

/** In piedi, con il bacino `up` busti sopra le caviglie. */
const standing = (up = 1.7) =>
  person({
    11: [500, 300],
    13: [500, 400],
    15: [500, 500],
    23: [500, 500],
    25: [500, 500 + (up * TORSO) / 2],
    27: [500, 500 + up * TORSO],
  });

/** In appoggio di lato, con il gomito a `elbow` gradi. */
const plank = (elbow: number) => {
  const a = ((180 - elbow) * Math.PI) / 180;
  return person({
    11: [700, 500],
    13: [700, 600],
    15: [700 + 100 * Math.sin(a), 600 + 100 * Math.cos(a)],
    23: [500, 500],
    25: [350, 600],
    27: [200, 700],
  });
};

/** Sdraiati: `drop` = spalle più in alto delle caviglie, `knee` sopra il bacino (in busti). */
const lying = (drop = 0, knee = 0.6) =>
  person({
    11: [200, 800],
    13: [300, 800],
    15: [400, 800],
    23: [400, 800],
    25: [520, 800 - knee * TORSO],
    27: [600, 800 + drop * TORSO],
  });

/** Due secondi a 20 analisi al secondo: l'istante del primo "pronto", o `null`. */
function first(id: ReadyId, frames: (i: number) => Frame, seconds = 3, start = 0) {
  const ready = createReady(id);
  for (let i = 0; i <= seconds * 20; i++) {
    const t = start + i * 50;
    if (ready(t, frames(i), SIZE).ok) return t - start;
  }
  return null;
}
const missing = (id: ReadyId, frame: Frame) => createReady(id)(0, frame, SIZE).missing;
const moved = (frame: Point[], dx: number, joints: number[]) =>
  frame.map((p, i) => (joints.includes(i) ? { ...p, x: p.x + dx / 1000 } : p));
const ALL = Array.from({ length: 33 }, (_, i) => i);

describe('via quando sei pronto (T-929)', () => {
  it('LAB-165: posa giusta e ferma da 1 s, non prima', () => {
    expect(first('squat', () => standing())).toBe(1000);
    expect(createReady('squat')(0, standing(), SIZE)).toEqual({ ok: false, missing: STILL_TEXT });
    const ready = createReady('squat');
    for (let t = 0; t <= 950; t += 50) expect(ready(t, standing(), SIZE).ok).toBe(false);
    expect(ready(1000, standing(), SIZE)).toEqual({ ok: true, missing: '' });
  });

  it('LAB-166: ferma vuol dire entro 0,1 busti; spalle, bacino e caviglie', () => {
    const sway = (pixels: number, joints = ALL) =>
      first('squat', (i) => moved(standing(), i % 2 ? pixels : 0, joints));
    expect(sway(0.09 * TORSO)).not.toBeNull();
    expect(sway(0.12 * TORSO)).toBeNull();
    for (const joints of [
      [11, 12],
      [23, 24],
      [27, 28],
    ]) {
      expect(sway(0.12 * TORSO, joints)).toBeNull();
    }
    // Le mani possono muoversi.
    expect(sway(300, [15, 16])).not.toBeNull();
  });

  it('LAB-187: un solo fotogramma che salta non blocca il via', () => {
    const jumped = person({
      11: [560, 300],
      13: [500, 400],
      15: [500, 500],
      23: [500, 500],
      25: [500, 670],
      27: [500, 840],
    });
    const ready = createReady('squat');
    let result = ready(0, standing(), SIZE);
    for (let i = 1; i <= 16; i++) result = ready(i * 66, i === 8 ? jumped : standing(), SIZE);
    expect(result.ok).toBe(true);
  });

  it('LAB-167: di tre quarti il lato coperto salta da solo e non blocca', () => {
    expect(first('squat', (i) => moved(standing(), i % 3 ? 0 : 60, [24, 28]))).toBe(1000);
  });

  it('LAB-168: dopo un buco o una posa sbagliata il secondo ricomincia', () => {
    const ready = createReady('squat');
    for (let t = 0; t <= 800; t += 50) ready(t, standing(), SIZE);
    expect(ready(1400, standing(), SIZE).ok).toBe(false);
    for (let t = 1450; t <= 2350; t += 50) expect(ready(t, standing(), SIZE).ok).toBe(false);
    expect(ready(2400, standing(), SIZE).ok).toBe(true);
    expect(first('squat', (i) => (i === 10 ? standing(1) : standing()))).toBe(1550);
    expect(first('squat', (i) => (i === 10 ? null : standing()))).toBe(1550);
  });

  it('LAB-169: squat e affondi, il bacino alto almeno 1,35 e 1,15 busti', () => {
    expect(first('squat', () => standing(1.36))).not.toBeNull();
    expect(first('squat', () => standing(1.34))).toBeNull();
    expect(first('affondi', () => standing(1.16))).not.toBeNull();
    expect(first('affondi', () => standing(1.14))).toBeNull();
    expect(missing('squat', standing(1))).toBe('Stai in piedi, con le gambe distese.');
    expect(missing('affondi', standing(1))).toBe('Stai in piedi, a piedi uniti.');
    // Sdraiati non è in piedi, anche se le caviglie sono più in basso.
    expect(missing('squat', plank(170))).toBe('Stai in piedi, con le gambe distese.');
    expect(missing('squat', null)).toBe('Non ti vedo');
    // Chinato in avanti a gambe tese: il bacino è alto, ma non è in piedi.
    const bent = { 11: [700, 520], 23: [500, 500], 27: [500, 840] } as const;
    expect(missing('squat', person(bent))).toBe('Stai in piedi, con le gambe distese.');
  });

  it('LAB-170: flessioni, braccia tese almeno a 150°; fermi i polsi, non le caviglie', () => {
    expect(first('flessioni', () => plank(152))).toBe(1000);
    expect(missing('flessioni', plank(148))).toBe('Stendi le braccia.');
    const sway = (joints: number[]) =>
      first('flessioni', (i) => moved(plank(175), i % 2 ? 40 : 0, joints));
    expect(sway([15, 16])).toBeNull();
    expect(sway([27, 28])).toBe(1000);
  });

  it('LAB-171: ponte, sdraiati con le ginocchia piegate', () => {
    expect(first('ponte', () => lying())).toBe(1000);
    expect(first('ponte', () => lying(0.14))).not.toBeNull();
    expect(first('ponte', () => lying(0.16))).toBeNull();
    expect(first('ponte', () => lying(-0.16))).toBeNull();
    expect(first('ponte', () => lying(0, 0.21))).not.toBeNull();
    expect(first('ponte', () => lying(0, 0.19))).toBeNull();
    expect(missing('ponte', standing())).toBe('Sdraiati sulla schiena, con le ginocchia piegate.');
  });
});
