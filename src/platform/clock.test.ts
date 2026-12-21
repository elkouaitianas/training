import { describe, expect, it } from 'vitest';
import { createFakeClock, systemClock } from './clock';

describe('clock', () => {
  it('REQ-RUN-14: systemClock è monotono e usa performance.now', () => {
    const a = systemClock.now();
    const b = systemClock.now();
    expect(b).toBeGreaterThanOrEqual(a);
  });
  it('REQ-RUN-14: orologio finto parte da start (default 0)', () => {
    expect(createFakeClock().now()).toBe(0);
    expect(createFakeClock(50).now()).toBe(50);
  });
  it('REQ-RUN-14: advance e set muovono l’orologio', () => {
    const c = createFakeClock(10);
    c.advance(5);
    expect(c.now()).toBe(15);
    c.advance(0);
    expect(c.now()).toBe(15);
    c.set(100);
    expect(c.now()).toBe(100);
  });
  it('REQ-RUN-14: advance negativo lancia errore (monotono)', () => {
    const c = createFakeClock(10);
    expect(() => c.advance(-1)).toThrow();
    expect(c.now()).toBe(10);
  });
});
