import { describe, expect, it, vi } from 'vitest';
import { onVisibilityChange } from './visibility';

function fakeDoc(state: 'visible' | 'hidden' = 'visible') {
  const target = new EventTarget();
  const doc = target as unknown as { visibilityState: string };
  doc.visibilityState = state;
  return {
    doc: target as unknown as Document,
    set(s: 'visible' | 'hidden') {
      doc.visibilityState = s;
      target.dispatchEvent(new Event('visibilitychange'));
    },
  };
}

describe('visibility', () => {
  it('REQ-RUN-14: chiama cb con hidden=true/false a ogni cambio', () => {
    const f = fakeDoc();
    const cb = vi.fn();
    onVisibilityChange(cb, { document: f.doc });
    f.set('hidden');
    f.set('visible');
    expect(cb.mock.calls).toEqual([[true], [false]]);
  });
  it('REQ-RUN-14: unsubscribe interrompe le notifiche', () => {
    const f = fakeDoc();
    const cb = vi.fn();
    const off = onVisibilityChange(cb, { document: f.doc });
    off();
    f.set('hidden');
    expect(cb).not.toHaveBeenCalled();
  });
  it('REQ-RUN-14: usa il document globale per default', () => {
    const cb = vi.fn();
    const off = onVisibilityChange(cb);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(cb).toHaveBeenCalledWith(false);
    off();
  });
});
