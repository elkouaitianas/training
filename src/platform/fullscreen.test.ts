import { afterEach, describe, expect, it, vi } from 'vitest';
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
  afterEach(() => vi.unstubAllGlobals());

  const media = (installed: boolean) =>
    vi.fn((query: string) => ({ matches: installed && query === '(display-mode: standalone)' }));

  it('REQ-RUN-12: app installata, requestFullscreen mai chiamato', async () => {
    const f = fakeDoc();
    const fs = createFullscreen({ document: f.doc, matchMedia: media(true) });
    await fs.enter();
    await fs.enter();
    expect(f.requestFullscreen).not.toHaveBeenCalled();
  });
  it('REQ-RUN-12: nel browser requestFullscreen è chiamato', async () => {
    const f = fakeDoc();
    const matchMedia = media(false);
    await createFullscreen({ document: f.doc, matchMedia }).enter();
    expect(matchMedia).toHaveBeenCalledWith('(display-mode: standalone)');
    expect(f.requestFullscreen).toHaveBeenCalledOnce();
  });
  it('REQ-RUN-12: matchMedia assente, si comporta come nel browser', async () => {
    vi.stubGlobal('matchMedia', undefined);
    const f = fakeDoc();
    await createFullscreen({ document: f.doc }).enter();
    expect(f.requestFullscreen).toHaveBeenCalledOnce();
  });
  it('REQ-RUN-12: usa matchMedia globale per default', async () => {
    vi.stubGlobal('matchMedia', media(true));
    const f = fakeDoc();
    await createFullscreen({ document: f.doc }).enter();
    expect(f.requestFullscreen).not.toHaveBeenCalled();
  });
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
