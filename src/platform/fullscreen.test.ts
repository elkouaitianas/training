import { describe, expect, it, vi } from 'vitest';
import { createFullscreen } from './fullscreen';

function fakeDoc(opts: { api?: boolean; active?: boolean; reject?: boolean } = {}) {
  const { api = true, active = false, reject = false } = opts;
  const requestFullscreen = vi.fn(() =>
    reject ? Promise.reject(new Error('no')) : Promise.resolve(),
  );
  const exitFullscreen = vi.fn(() =>
    reject ? Promise.reject(new Error('no')) : Promise.resolve(),
  );
  const doc = {
    documentElement: api ? { requestFullscreen } : {},
    fullscreenElement: active ? {} : null,
    exitFullscreen,
  } as unknown as Document;
  return { doc, requestFullscreen, exitFullscreen };
}

describe('fullscreen', () => {
  it('REQ-RUN-12: enter chiama requestFullscreen sulla radice', async () => {
    const f = fakeDoc();
    await createFullscreen({ document: f.doc }).enter();
    expect(f.requestFullscreen).toHaveBeenCalledOnce();
  });
  it('REQ-RUN-12: enter con API assente non fa nulla', async () => {
    const f = fakeDoc({ api: false });
    await expect(createFullscreen({ document: f.doc }).enter()).resolves.toBeUndefined();
  });
  it('REQ-RUN-12: enter se già attivo non richiede di nuovo', async () => {
    const f = fakeDoc({ active: true });
    await createFullscreen({ document: f.doc }).enter();
    expect(f.requestFullscreen).not.toHaveBeenCalled();
  });
  it('REQ-RUN-12: errore di enter ignorato', async () => {
    const f = fakeDoc({ reject: true });
    await expect(createFullscreen({ document: f.doc }).enter()).resolves.toBeUndefined();
  });
  it('REQ-RUN-12: exit esce solo se attivo', async () => {
    const on = fakeDoc({ active: true });
    await createFullscreen({ document: on.doc }).exit();
    expect(on.exitFullscreen).toHaveBeenCalledOnce();
    const off = fakeDoc();
    await createFullscreen({ document: off.doc }).exit();
    expect(off.exitFullscreen).not.toHaveBeenCalled();
  });
  it('REQ-RUN-12: errore di exit ignorato', async () => {
    const f = fakeDoc({ active: true, reject: true });
    await expect(createFullscreen({ document: f.doc }).exit()).resolves.toBeUndefined();
  });
  it('REQ-RUN-12: usa il document globale per default (jsdom senza API: nessun errore)', async () => {
    const fs = createFullscreen();
    await expect(fs.enter()).resolves.toBeUndefined();
    await expect(fs.exit()).resolves.toBeUndefined();
  });
  it('REQ-RUN-12: exit con exitFullscreen assente non lancia', async () => {
    const f = fakeDoc({ active: true });
    (f.doc as unknown as { exitFullscreen?: unknown }).exitFullscreen = undefined;
    await expect(createFullscreen({ document: f.doc }).exit()).resolves.toBeUndefined();
  });
});
