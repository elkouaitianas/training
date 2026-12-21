import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestPersistentStorage } from './persist';

const storageOf = (persist: unknown): StorageManager => ({ persist }) as unknown as StorageManager;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('persist', () => {
  it('REQ-DATA-01: ritorna true quando il browser concede lo storage persistente', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    expect(await requestPersistentStorage({ storage: storageOf(persist) })).toBe(true);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('REQ-DATA-01: ritorna false quando il browser nega', async () => {
    expect(
      await requestPersistentStorage({ storage: storageOf(vi.fn().mockResolvedValue(false)) }),
    ).toBe(false);
  });

  it('REQ-DATA-01: ritorna false se persist non risolve a un booleano vero', async () => {
    expect(
      await requestPersistentStorage({ storage: storageOf(vi.fn().mockResolvedValue('yes')) }),
    ).toBe(false);
  });

  it('REQ-DATA-01: ritorna false se persist rifiuta, senza lanciare errori', async () => {
    const persist = vi.fn().mockRejectedValue(new Error('no'));
    expect(await requestPersistentStorage({ storage: storageOf(persist) })).toBe(false);
  });

  it('REQ-DATA-01: ritorna false se persist lancia in modo sincrono', async () => {
    const persist = vi.fn(() => {
      throw new Error('boom');
    });
    expect(await requestPersistentStorage({ storage: storageOf(persist) })).toBe(false);
  });

  it('REQ-DATA-01: ritorna false se storage non ha persist', async () => {
    expect(await requestPersistentStorage({ storage: storageOf(undefined) })).toBe(false);
  });

  it('REQ-DATA-01: usa navigator.storage quando non si passa storage', async () => {
    const persist = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('navigator', { storage: { persist } });
    expect(await requestPersistentStorage()).toBe(true);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('REQ-DATA-01: ritorna false se navigator.storage manca', async () => {
    vi.stubGlobal('navigator', {});
    expect(await requestPersistentStorage()).toBe(false);
  });

  it('REQ-DATA-01: ritorna false se navigator non esiste', async () => {
    vi.stubGlobal('navigator', undefined);
    expect(await requestPersistentStorage()).toBe(false);
  });
});
