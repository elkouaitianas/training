import { describe, expect, it } from 'vitest';
import { createVoice } from './voice';

class FakeUtterance {
  lang = '';
  rate = 0;
  pitch = 0;
  voice: unknown = null;
  constructor(public text: string) {}
}

function fakeSynth(voices: { lang: string; name: string }[]) {
  const listeners: Record<string, (() => void)[]> = {};
  const log: string[] = [];
  const spoken: FakeUtterance[] = [];
  const synth = {
    voices,
    getVoices: () => synth.voices,
    cancel: () => void log.push('cancel'),
    speak: (u: FakeUtterance) => {
      log.push('speak');
      spoken.push(u);
    },
    addEventListener: (n: string, cb: () => void) => {
      (listeners[n] ??= []).push(cb);
    },
  };
  return { synth, listeners, log, spoken };
}
const make = (s: ReturnType<typeof fakeSynth>) =>
  createVoice({
    speechSynthesis: s.synth as unknown as SpeechSynthesis,
    Utterance: FakeUtterance as unknown as typeof SpeechSynthesisUtterance,
  });

describe('REQ-AUD-02 voce', () => {
  it('REQ-AUD-02 it-IT, rate 1, pitch 1, testo esatto senza prefissi', () => {
    const s = fakeSynth([]);
    make(s).speak('Scuòt');
    expect(s.spoken[0]).toMatchObject({ text: 'Scuòt', lang: 'it-IT', rate: 1, pitch: 1 });
  });

  it('REQ-AUD-02 sceglie la prima voce italiana', () => {
    const en = { lang: 'en-US', name: 'en' };
    const it1 = { lang: 'it-IT', name: 'it1' };
    const it2 = { lang: 'it-CH', name: 'it2' };
    const s = fakeSynth([{ lang: 'id-ID', name: 'id' }, en, it1, it2]);
    make(s).speak('Squat');
    expect(s.spoken[0]!.voice).toBe(it1);
  });

  it('REQ-AUD-02 getVoices che lancia: nessun errore', () => {
    const s = fakeSynth([]);
    s.synth.getVoices = () => {
      throw new Error('boom');
    };
    expect(() => make(s).speak('x')).not.toThrow();
  });

  it('REQ-AUD-02 nessuna voce italiana: voce predefinita non impostata', () => {
    const s = fakeSynth([{ lang: 'en-US', name: 'en' }]);
    make(s).speak('Squat');
    expect(s.spoken[0]!.voice).toBeNull();
  });

  it('REQ-AUD-02 voci in ritardo: voiceschanged aggiorna la scelta', () => {
    const s = fakeSynth([]);
    const v = make(s);
    v.speak('a');
    expect(s.spoken[0]!.voice).toBeNull();
    const it1 = { lang: 'it-IT', name: 'it1' };
    s.synth.voices = [it1];
    s.listeners.voiceschanged!.forEach((cb) => cb());
    v.speak('b');
    expect(s.spoken[1]!.voice).toBe(it1);
  });

  it('REQ-AUD-02 voce arrivata senza evento: trovata al momento di parlare', () => {
    const s = fakeSynth([]);
    const v = make(s);
    const it1 = { lang: 'it-IT', name: 'it1' };
    s.synth.voices = [it1];
    v.speak('a');
    expect(s.spoken[0]!.voice).toBe(it1);
  });

  it('REQ-AUD-02 ogni speak annulla la frase precedente', () => {
    const s = fakeSynth([]);
    const v = make(s);
    v.speak('a');
    v.speak('b');
    expect(s.log).toEqual(['cancel', 'speak', 'cancel', 'speak']);
  });

  it('REQ-AUD-02 cancel annulla la voce', () => {
    const s = fakeSynth([]);
    make(s).cancel();
    expect(s.log).toEqual(['cancel']);
  });

  it('REQ-AUD-02 synth senza addEventListener: nessun errore', () => {
    const s = fakeSynth([]);
    (s.synth as { addEventListener?: unknown }).addEventListener = undefined;
    expect(() => make(s).speak('x')).not.toThrow();
  });

  it('REQ-AUD-02 API assenti: nessun errore', () => {
    const v = createVoice();
    expect(() => v.speak('x')).not.toThrow();
    expect(() => v.cancel()).not.toThrow();
  });

  it('REQ-AUD-02 API di sistema usate di default', () => {
    const s = fakeSynth([]);
    const g = globalThis as unknown as Record<string, unknown>;
    g.speechSynthesis = s.synth;
    g.SpeechSynthesisUtterance = FakeUtterance;
    try {
      createVoice().speak('Ciao');
      expect(s.spoken[0]!.text).toBe('Ciao');
    } finally {
      delete g.speechSynthesis;
      delete g.SpeechSynthesisUtterance;
    }
  });

  it('REQ-AUD-02 errori dell’API non si propagano', () => {
    const s = fakeSynth([]);
    s.synth.speak = () => {
      throw new Error('boom');
    };
    const v = make(s);
    expect(() => v.speak('x')).not.toThrow();
    s.synth.cancel = () => {
      throw new Error('boom');
    };
    expect(() => v.cancel()).not.toThrow();
  });
});
