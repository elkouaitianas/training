import { describe, expect, it } from 'vitest';
import { capsulePath, type Point } from './capsule';

const NUM = /-?\d+(\.\d+)?/g;
/** Il path di una capsula: due archi e due tangenti. */
function parse(d: string) {
  const m = /^M(\S+) (\S+)A(.+?)L(\S+) (\S+)A(.+)Z$/.exec(d)!;
  const arc = (s: string) => s.match(NUM)!.map(Number);
  const [rx1, ry1, rot1, large1, sweep1, x2, y2] = arc(m[3]!);
  const [rx2, ry2, rot2, large2, sweep2, x4, y4] = arc(m[6]!);
  return {
    start: [Number(m[1]), Number(m[2])] as Point,
    first: { r: [rx1, ry1, rot1], large: large1, sweep: sweep1, end: [x2!, y2!] as Point },
    line: [Number(m[4]), Number(m[5])] as Point,
    second: { r: [rx2, ry2, rot2], large: large2, sweep: sweep2, end: [x4!, y4!] as Point },
  };
}
const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Gli estremi stanno sui cerchi e i lati dritti sono tangenti a entrambi. */
function expectTangent(p: Point, q: Point, r1: number, r2: number) {
  const c = parse(capsulePath(p, q, r1, r2));
  expect(c.first.r).toEqual([r1, r1, 0]);
  expect(c.second.r).toEqual([r2, r2, 0]);
  for (const [a, b] of [
    [c.first.end, c.line],
    [c.start, c.second.end],
  ] as const) {
    expect(dist(a, p)).toBeCloseTo(r1, 1);
    expect(dist(b, q)).toBeCloseTo(r2, 1);
    for (const [on, centre, r] of [
      [a, p, r1],
      [b, q, r2],
    ] as const) {
      const dot = (on[0] - centre[0]) * (b[0] - a[0]) + (on[1] - centre[1]) * (b[1] - a[1]);
      expect(Math.abs(dot) / (r * dist(a, b))).toBeLessThan(0.01);
    }
  }
  // I due lati stanno da parti opposte dell'asse.
  const side = (x: Point) => (q[0] - p[0]) * (x[1] - p[1]) - (q[1] - p[1]) * (x[0] - p[0]);
  expect(side(c.start)).toBeGreaterThan(0);
  expect(side(c.first.end)).toBeLessThan(0);
  expect([c.first.sweep, c.second.sweep]).toEqual([1, 1]);
  return c;
}

const circle = (x: string, y: string, r: number) =>
  `M${x} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0z`;

describe('capsulePath (REQ-ANI-02)', () => {
  it('REQ-ANI-02 raggi uguali: due mezzi cerchi e due lati paralleli', () => {
    const c = expectTangent([0, 0], [10, 0], 2, 2);
    expect([c.first.large, c.second.large]).toEqual([0, 0]);
    expect(c.start).toEqual([0, 2]);
    expect(c.line).toEqual([10, -2]);
  });

  it.each([
    [[3, 4], [40, -20], 9.5, 6.6],
    [[3, 4], [-30, 25], 9.6, 11],
    [[0, 0], [0, 12], 4.4, 4],
  ] as const)('REQ-ANI-02 raggi diversi da %j a %j: tangenti', (p, q, r1, r2) => {
    const c = expectTangent(p, q, r1, r2);
    // Il cerchio più grande fa l'arco lungo.
    expect([c.first.large, c.second.large]).toEqual(r1 > r2 ? [1, 0] : [0, 1]);
  });

  it('REQ-ANI-02 un cerchio contiene l’altro: resta il più grande, in entrambi i versi', () => {
    expect(capsulePath([10, 5], [11, 5], 8, 2)).toBe(circle('2.00', '5.00', 8));
    expect(capsulePath([10, 5], [11, 5], 2, 8)).toBe(circle('3.00', '5.00', 8));
  });

  it('REQ-ANI-02 punti coincidenti: un cerchio, nessun NaN', () => {
    expect(capsulePath([1, 2], [1, 2], 5, 5)).toBe(circle('-4.00', '2.00', 5));
    expect(capsulePath([1, 2], [1, 2], 3, 6)).toBe(circle('-5.00', '2.00', 6));
  });

  it('REQ-ANI-02 soglia di contenimento: fino a |r1 − r2| + 0,1 è un cerchio', () => {
    expect(capsulePath([0, 0], [3.1, 0], 6, 3)).toBe(circle('-6.00', '0.00', 6));
    expect(capsulePath([0, 0], [0.1, 0], 5, 5)).toBe(circle('-5.00', '0.00', 5));
    expect(capsulePath([0, 0], [3.2, 0], 6, 3)).toContain('L');
    expect(capsulePath([0, 0], [0.2, 0], 5, 5)).toContain('L');
  });

  it('REQ-ANI-02 mai NaN, anche con distanze piccole', () => {
    for (let i = 0; i <= 200; i++) {
      for (const [r1, r2] of [
        [9.5, 6.6],
        [6.6, 9.5],
        [5, 5],
      ] as const) {
        expect(capsulePath([0, 0], [i / 20, 0], r1, r2)).not.toMatch(/NaN|Infinity/);
      }
    }
  });
});
