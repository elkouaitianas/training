import { describe, expect, it, vi } from 'vitest';
import { createHaptics } from './haptics';

describe('REQ-AUD-03 vibrazione', () => {
  it('REQ-AUD-03 vibra per 40, 100, 200 ms', () => {
    const vibrate = vi.fn(() => true);
    const h = createHaptics({ navigator: { vibrate } as unknown as Navigator });
    h.vibrate('short');
    h.vibrate('medium');
    h.vibrate('long');
    expect(vibrate.mock.calls).toEqual([[40], [100], [200]]);
  });

  it('REQ-AUD-03 senza navigator.vibrate: nessun errore', () => {
    const h = createHaptics({ navigator: {} as Navigator });
    expect(() => h.vibrate('long')).not.toThrow();
  });

  it('REQ-AUD-03 senza navigator: nessun errore', () => {
    const g = globalThis as unknown as { navigator?: unknown };
    const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', { value: undefined, configurable: true });
    try {
      expect(() => createHaptics().vibrate('short')).not.toThrow();
    } finally {
      if (original) Object.defineProperty(globalThis, 'navigator', original);
      else delete g.navigator;
    }
  });

  it('REQ-AUD-03 navigator di sistema usato di default; errori ignorati', () => {
    const original = Object.getOwnPropertyDescriptor(navigator, 'vibrate');
    const spy = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', { value: spy, configurable: true });
    try {
      createHaptics().vibrate('medium');
      expect(spy).toHaveBeenCalledWith(100);
      Object.defineProperty(navigator, 'vibrate', {
        value: () => {
          throw new Error('boom');
        },
        configurable: true,
      });
      expect(() => createHaptics().vibrate('medium')).not.toThrow();
    } finally {
      if (original) Object.defineProperty(navigator, 'vibrate', original);
      else delete (navigator as unknown as { vibrate?: unknown }).vibrate;
    }
  });
});
