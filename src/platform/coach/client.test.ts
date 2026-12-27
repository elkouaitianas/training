import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPoseClient } from './client';
import type { FromWorker, ToWorker } from './protocol';

const files = { loader: new Blob(), wasm: new Blob(), model: new Blob() };
afterEach(() => vi.unstubAllGlobals());

function setup() {
  const posted: ToWorker[] = [];
  const worker = {
    onmessage: null as ((e: { data: FromWorker }) => void) | null,
    onerror: null as (() => void) | null,
    postMessage: vi.fn((message: ToWorker) => void posted.push(message)),
    terminate: vi.fn(),
  };
  const events = { pose: vi.fn(), error: vi.fn() };
  const client = createPoseClient(files, events, () => worker as unknown as Worker);
  const answer = (data: FromWorker) => worker.onmessage!({ data });
  return { client, worker, events, posted, answer };
}

const tick = () => new Promise((resolve) => setTimeout(resolve));

describe('rilevamento nel worker, lato pagina (T-935)', () => {
  it('parte con i file scaricati e la GPU per prima', async () => {
    const h = setup();
    expect(h.posted).toEqual([{ type: 'init', files, delegate: 'GPU' }]);
    h.answer({ type: 'ready', delegate: 'CPU' });
    await expect(h.client.ready).resolves.toBeUndefined();
  });

  it('un fotogramma alla volta: occupato finché non risponde', async () => {
    const bitmap = { close: vi.fn() };
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => bitmap),
    );
    const h = setup();
    expect(h.client.busy).toBe(false);
    h.client.send({} as ImageBitmapSource);
    expect(h.client.busy).toBe(true);
    await tick();
    expect(h.worker.postMessage).toHaveBeenLastCalledWith({ type: 'frame', bitmap }, [bitmap]);
    h.answer({ type: 'pose', delegate: 'CPU', points: null });
    expect(h.client.busy).toBe(false);
    expect(h.events.pose).toHaveBeenCalledWith(null);
    h.client.restart();
    expect(h.posted.at(-1)).toEqual({ type: 'restart' });
  });

  it('fotogramma non leggibile: si riprova', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(() => Promise.reject(new Error('no'))),
    );
    const h = setup();
    h.client.send({} as ImageBitmapSource);
    await tick();
    expect(h.client.busy).toBe(false);
  });

  it.each(['messaggio', 'evento'])('errore del worker (%s): non parte e avvisa', async (how) => {
    const h = setup();
    if (how === 'evento') h.worker.onerror!();
    else h.answer({ type: 'error', message: 'x' });
    await expect(h.client.ready).rejects.toThrow();
    expect(h.events.error).toHaveBeenCalledTimes(1);
  });

  it('chiuso: termina il worker e ignora ciò che arriva', async () => {
    const bitmap = { close: vi.fn() };
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => bitmap),
    );
    const h = setup();
    h.client.send({} as ImageBitmapSource);
    h.client.close();
    await expect(h.client.ready).rejects.toThrow();
    await tick();
    expect(bitmap.close).toHaveBeenCalled();
    expect(h.posted).toHaveLength(1);
    expect(h.worker.terminate).toHaveBeenCalled();
    h.answer({ type: 'pose', delegate: 'CPU', points: null });
    h.worker.onerror!();
    expect(h.events.pose).not.toHaveBeenCalled();
    expect(h.events.error).not.toHaveBeenCalled();
  });
});
