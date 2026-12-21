import { describe, expect, it, vi } from 'vitest';
import { createWakeLock } from './wakeLock';

function setup(opts: { api?: boolean; reject?: boolean } = {}) {
  const { api = true, reject = false } = opts;
  const sentinels: { release: ReturnType<typeof vi.fn>; fire: () => void }[] = [];
  const request = vi.fn(async () => {
    if (reject) throw new Error('negato');
    const t = new EventTarget();
    const s = Object.assign(t, {
      release: vi.fn(async () => undefined),
      fire: () => t.dispatchEvent(new Event('release')),
    });
    sentinels.push(s);
    return s as unknown as WakeLockSentinel;
  });
  const nav = (api ? { wakeLock: { request } } : {}) as unknown as Navigator;
  const target = new EventTarget();
  const d = target as unknown as { visibilityState: string };
  d.visibilityState = 'visible';
  const doc = target as unknown as Document;
  const setVis = (s: 'visible' | 'hidden') => {
    d.visibilityState = s;
    target.dispatchEvent(new Event('visibilitychange'));
  };
  return { nav, doc, request, sentinels, setVis };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('wakeLock', () => {
  it('REQ-RUN-11: acquire richiede "screen" e diventa attivo', async () => {
    const s = setup();
    const w = createWakeLock({ navigator: s.nav, document: s.doc });
    expect(w.active).toBe(false);
    await w.acquire();
    expect(s.request).toHaveBeenCalledWith('screen');
    expect(w.active).toBe(true);
  });
  it('REQ-RUN-11: API assente: nessun errore, active false', async () => {
    const s = setup({ api: false });
    const w = createWakeLock({ navigator: s.nav, document: s.doc });
    await expect(w.acquire()).resolves.toBeUndefined();
    expect(w.active).toBe(false);
  });
  it('REQ-RUN-11: richiesta rifiutata: nessun errore, active false', async () => {
    const s = setup({ reject: true });
    const w = createWakeLock({ navigator: s.nav, document: s.doc });
    await expect(w.acquire()).resolves.toBeUndefined();
    expect(w.active).toBe(false);
  });
  it('REQ-RUN-11: riacquisisce al ritorno visibile dopo il rilascio del browser', async () => {
    const s = setup();
    const w = createWakeLock({ navigator: s.nav, document: s.doc });
    await w.acquire();
    s.setVis('hidden');
    s.sentinels[0]?.fire();
    expect(w.active).toBe(false);
    s.setVis('visible');
    await flush();
    expect(s.request).toHaveBeenCalledTimes(2);
    expect(w.active).toBe(true);
  });
  it('REQ-RUN-11: nessuna richiesta se nascosto o già attivo', async () => {
    const s = setup();
    const w = createWakeLock({ navigator: s.nav, document: s.doc });
    await w.acquire();
    s.setVis('visible');
    await flush();
    expect(s.request).toHaveBeenCalledTimes(1);
    s.sentinels[0]?.fire();
    s.setVis('hidden');
    await flush();
    expect(s.request).toHaveBeenCalledTimes(1);
  });
  it('REQ-RUN-11: dopo release non riacquisisce e rilascia il lock', async () => {
    const s = setup();
    const w = createWakeLock({ navigator: s.nav, document: s.doc });
    await w.acquire();
    await w.release();
    expect(s.sentinels[0]?.release).toHaveBeenCalledOnce();
    expect(w.active).toBe(false);
    s.setVis('visible');
    await flush();
    expect(s.request).toHaveBeenCalledTimes(1);
  });
  it('REQ-RUN-11: il listener visibilitychange viene rimosso dopo release', async () => {
    const s = setup();
    const add = vi.spyOn(s.doc, 'addEventListener');
    const remove = vi.spyOn(s.doc, 'removeEventListener');
    const w = createWakeLock({ navigator: s.nav, document: s.doc });
    await w.acquire();
    await w.acquire();
    expect(add).toHaveBeenCalledTimes(1);
    await w.release();
    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove.mock.calls[0]?.[0]).toBe('visibilitychange');
  });
  it('REQ-RUN-11: chiamate ripetute senza errori né lock doppi', async () => {
    const s = setup();
    const w = createWakeLock({ navigator: s.nav, document: s.doc });
    await Promise.all([w.acquire(), w.acquire()]);
    await w.acquire();
    expect(s.request).toHaveBeenCalledTimes(1);
    await w.release();
    await expect(w.release()).resolves.toBeUndefined();
    expect(s.sentinels[0]?.release).toHaveBeenCalledOnce();
  });
  it('REQ-RUN-11: release durante una richiesta in corso rilascia il lock ottenuto', async () => {
    const s = setup();
    const w = createWakeLock({ navigator: s.nav, document: s.doc });
    const p = w.acquire();
    await w.release();
    await p;
    expect(w.active).toBe(false);
    expect(s.sentinels[0]?.release).toHaveBeenCalledOnce();
  });
  it('REQ-RUN-11: errore nel rilascio ignorato', async () => {
    const s = setup();
    const w = createWakeLock({ navigator: s.nav, document: s.doc });
    await w.acquire();
    s.sentinels[0]?.release.mockRejectedValueOnce(new Error('x'));
    await expect(w.release()).resolves.toBeUndefined();
  });
  it('REQ-RUN-11: release senza acquire non fa nulla; globali di default', async () => {
    const w = createWakeLock();
    await expect(w.release()).resolves.toBeUndefined();
    await expect(w.acquire()).resolves.toBeUndefined(); // jsdom senza wakeLock
    expect(w.active).toBe(false);
    await w.release();
  });
});
