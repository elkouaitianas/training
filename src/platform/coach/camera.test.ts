import { afterEach, describe, expect, it, vi } from 'vitest';
import { cameraErrorKind, openCamera } from './camera';

afterEach(() => vi.unstubAllGlobals());

describe('fotocamera del Coach (T-935)', () => {
  it.each([
    ['NotAllowedError', 'denied'],
    ['SecurityError', 'denied'],
    ['NotFoundError', 'missing'],
    ['OverconstrainedError', 'missing'],
    ['NotReadableError', 'busy'],
    ['AbortError', 'busy'],
    ['InvalidStateError', 'other'],
  ])('%s → %s', (name, kind) => {
    expect(cameraErrorKind(new DOMException('', name))).toBe(kind);
  });

  it('un errore qualunque è "other"', () => {
    expect(cameraErrorKind(new Error('NotAllowedError'))).toBe('other');
  });

  it('REQ-COA-06: chiede la sola fotocamera frontale, senza audio', async () => {
    const stream = {} as MediaStream;
    const getUserMedia = vi.fn(async () => stream);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    expect(await openCamera()).toBe(stream);
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
    });
  });

  it('senza fotocamere nel browser: "non trovata"', async () => {
    vi.stubGlobal('navigator', {});
    await expect(openCamera()).rejects.toMatchObject({ name: 'NotFoundError' });
  });
});
