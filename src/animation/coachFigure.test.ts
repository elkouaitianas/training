import { describe, expect, it } from 'vitest';
import { createExit } from '../domain/coach/exit';
import { band, between, BOX, createVisibility, scale, shapes } from './coachFigure';
import type { Point } from '../domain/coach/pose';
import * as S from '../domain/coach/sim';

const person = () => S.view(S.STAND, { yaw: 0 });
const seen = (frame: Point[], joints: number[], v: number) =>
  frame.map((p, i) => (joints.includes(i) ? { ...p, v } : p));
const all = [true, true, true, true, true, true, true, true];

describe('sagoma (T-929)', () => {
  it('LAB-177: incerto sotto 0,5 con isteresi, dopo 200 ms', () => {
    const visibility = createVisibility();
    // Il primo fotogramma decide a 0,5.
    expect(createVisibility()(0, seen(person(), [13], 0.49))[4]).toBe(false);
    expect(createVisibility()(0, seen(person(), [13], 0.51))[4]).toBe(true);
    const at = (t: number, v: number) => visibility(t, seen(person(), [13], v))[4];
    expect(at(0, 0.9)).toBe(true);
    expect(at(100, 0.4)).toBe(true);
    expect(at(500, 0.4)).toBe(true);
    expect(at(600, 0.2)).toBe(true);
    expect(at(750, 0.2)).toBe(true);
    expect(at(800, 0.2)).toBe(false);
    expect(at(900, 0.6)).toBe(false);
    expect(at(1400, 0.6)).toBe(false);
    expect(at(1500, 0.7)).toBe(false);
    // Un attimo di dubbio fa ripartire il tempo.
    expect(at(1600, 0.6)).toBe(false);
    expect(at(1700, 0.7)).toBe(false);
    expect(at(1850, 0.7)).toBe(false);
    expect(at(1900, 0.7)).toBe(true);
  });

  it('LAB-178: tra due campioni la figura va in linea retta', () => {
    const from = person();
    const to = from.map((p) => ({ x: p.x + 0.1, y: p.y - 0.2, v: 0.3 }));
    expect(between(from, to, 0)[11]).toMatchObject({ x: from[11]!.x, y: from[11]!.y });
    const half = between(from, to, 0.5)[11]!;
    expect(half.x).toBeCloseTo(from[11]!.x + 0.05);
    expect(half.y).toBeCloseTo(from[11]!.y - 0.1);
    expect(half.v).toBe(0.3);
    expect(between(from, to, 1)[11]!.x).toBeCloseTo(to[11]!.x);
  });

  it('LAB-179: braccia incerte nascoste, gambe attenuate, busto e testa sempre', () => {
    const frame = seen(person(), [0, 7, 8, 11, 12, 23, 24], 0);
    const k = scale(frame, S.SIZE);
    const full = shapes(frame, S.SIZE, k, all);
    expect(full).toHaveLength(10);
    expect(full.every((s) => s.opacity === 1 && !s.d.includes('NaN'))).toBe(true);
    // Senza braccia sicure e senza gambe sicure: quattro tratti di gambe attenuati e il resto.
    const none = shapes(
      frame,
      S.SIZE,
      k,
      all.map(() => false),
    );
    expect(none.map((s) => s.opacity)).toEqual([0.4, 0.4, 0.4, 0.4, 1, 1]);
    const noArms = shapes(frame, S.SIZE, k, [true, true, true, true, false, false, false, false]);
    expect(noArms).toHaveLength(6);
    expect(noArms.every((s) => s.opacity === 1)).toBe(true);
    // La testa è un cerchio tra le orecchie.
    expect(none.at(-1)!.d).toMatch(/a.* 0 1 1 /);
    // Di profilo il busto è più sottile: spalle vicine rispetto all'unità.
    const torso = (width: number) =>
      shapes(
        frame.map((p, i) =>
          i === 11 ? { ...p, x: 0.5 } : i === 12 ? { ...p, x: 0.5 + width / S.SIZE.w } : p,
        ),
        S.SIZE,
        2,
        all.map(() => false),
      ).at(-2)!.d;
    expect(torso(29)).toContain('A13 13');
    expect(torso(31)).toContain('A20 20');
  });

  it('LAB-180: in piedi tutta l’immagine, a terra tutta la larghezza e una fascia ferma', () => {
    const portrait = { w: 720, h: 1280 };
    const frame = S.view(S.supine(0));
    expect(band(frame, portrait, false)).toEqual({ x: 0, y: 0, ...portrait });
    const low = (y: number) => frame.map((p) => ({ ...p, y }));
    const h = (720 * BOX.floor.h) / BOX.floor.w;
    expect(band(low(0.5), portrait, true)).toEqual({ x: 0, y: 640 - h / 2, w: 720, h });
    // Non esce dall'immagine.
    expect(band(low(0.99), portrait, true).y).toBeCloseTo(1280 - h);
    expect(band(low(0.01), portrait, true).y).toBe(0);
    // In orizzontale la fascia è più alta dell'immagine: l'immagine sta in mezzo.
    const wide = band(low(0.8), S.SIZE, true);
    expect(wide.w).toBe(1280);
    expect(wide.y).toBeCloseTo((720 - (1280 * BOX.floor.h) / BOX.floor.w) / 2);
  });

  it('LAB-181: fuori se spalle o bacino passano i lati, o non c’è nessuno, per 200 ms', () => {
    const at = (x: number, joint: number) =>
      person().map((p, i) => (i === joint ? { ...p, x } : p));
    for (const [frame, out] of [
      [null, true],
      [at(0.01, 11), true],
      [at(0.99, 24), true],
      [at(0.03, 12), false],
      [at(0.97, 23), false],
      [at(0.01, 15), false],
      [person(), false],
    ] as const) {
      const exit = createExit();
      expect(exit(0, frame)).toBe(false);
      expect(exit(150, frame)).toBe(false);
      expect(exit(200, frame)).toBe(out);
      // Al rientro torna subito, e il tempo ricomincia.
      expect(exit(250, person())).toBe(false);
      expect(exit(300, frame)).toBe(false);
    }
  });

  it('LAB-188: lo stesso controllo, più paziente, per dirlo a voce dopo 1,5 s', () => {
    const away = createExit(1500);
    expect([0, 1400, 1500, 1600].map((t) => away(t, null))).toEqual([false, false, true, true]);
  });

  it('LAB-182: l’unità è il busto, o le spalle quando il busto si accorcia', () => {
    const points = person();
    const set = (i: number, x: number, y: number) => void (points[i] = { x, y, v: 1 });
    const size = { w: 100, h: 100 };
    set(11, 0.4, 0.2);
    set(12, 0.6, 0.2);
    set(23, 0.45, 0.56);
    set(24, 0.55, 0.56);
    expect(scale(points, size)).toBeCloseTo(1);
    set(23, 0.45, 0.25);
    set(24, 0.55, 0.25);
    expect(scale(points, size)).toBeCloseTo(20 / 36);
  });
});
