import { describe, expect, it, vi } from 'vitest';
import { createVoice } from './voice';

class FakeUtterance {
  lang = '';
  rate = 0;
  pitch = 0;
  voice: unknown = null;
  onstart: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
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

describe('REQ-AUD-01 REQ-AUD-06 voce disponibile', () => {
  const italian = { lang: 'it-IT', name: 'it' };
  const arrive = (s: ReturnType<typeof fakeSynth>, voices: (typeof italian)[]) => {
    s.synth.voices = voices;
    s.listeners.voiceschanged!.forEach((cb) => cb());
  };

  it('falsa senza sintesi', () => {
    expect(createVoice().available!()).toBe(false);
  });

  it('falsa con elenco vuoto o sole voci straniere; vera con una voce italiana', () => {
    expect(make(fakeSynth([])).available!()).toBe(false);
    expect(make(fakeSynth([{ lang: 'en-US', name: 'en' }])).available!()).toBe(false);
    expect(make(fakeSynth([italian])).available!()).toBe(true);
  });

  it('voci arrivate dopo, con o senza evento', () => {
    const s = fakeSynth([]);
    const v = make(s);
    arrive(s, [italian]);
    expect(v.available!()).toBe(true);
    const silent = fakeSynth([]);
    const later = make(silent);
    silent.synth.voices = [italian];
    expect(later.available!()).toBe(true);
  });

  it('elenco vuoto ma la frase parte: vera (Android)', () => {
    const s = fakeSynth([]);
    const v = make(s);
    v.speak('Squat');
    expect(v.available!()).toBe(false);
    s.spoken[0]!.onstart!();
    expect(v.available!()).toBe(true);
  });

  it('sole voci straniere: falsa anche se la frase parte', () => {
    const s = fakeSynth([{ lang: 'en-US', name: 'en' }]);
    const v = make(s);
    v.speak('a');
    s.spoken[0]!.onstart!();
    expect(v.available!()).toBe(false);
  });

  it('partita con l’elenco vuoto, poi arrivano sole voci straniere: falsa', () => {
    const s = fakeSynth([]);
    const v = make(s);
    v.speak('a');
    s.spoken[0]!.onstart!();
    arrive(s, [{ lang: 'en-US', name: 'en' }]);
    expect(v.available!()).toBe(false);
  });

  it('getVoices che lancia: vale la frase partita', () => {
    const s = fakeSynth([]);
    s.synth.getVoices = () => {
      throw new Error('no');
    };
    const v = make(s);
    v.speak('a');
    s.spoken[0]!.onstart!();
    expect(v.available!()).toBe(true);
  });

  it('partita, poi un errore: voiceschanged senza voce italiana non la riattiva', () => {
    const s = fakeSynth([]);
    const v = make(s);
    v.speak('a');
    s.spoken[0]!.onstart!();
    s.spoken[0]!.onerror!({ error: 'synthesis-failed' });
    arrive(s, []);
    expect(v.available!()).toBe(false);
  });

  it.each(['interrupted', 'canceled'])('errore %s ignorato', (error) => {
    const s = fakeSynth([italian]);
    const v = make(s);
    v.speak('a');
    s.spoken[0]!.onerror!({ error });
    expect(v.available!()).toBe(true);
  });

  it.each(['synthesis-failed', 'not-allowed'])(
    'errore asincrono %s: falsa finché una frase non parte',
    (error) => {
      const s = fakeSynth([italian]);
      const v = make(s);
      v.speak('a');
      s.spoken[0]!.onstart!();
      s.spoken[0]!.onerror!({ error });
      expect(v.available!()).toBe(false);
      v.speak('b');
      expect(s.spoken).toHaveLength(2);
      expect(v.available!()).toBe(false);
      s.spoken[1]!.onstart!();
      expect(v.available!()).toBe(true);
    },
  );

  it('dopo un errore torna vera con voiceschanged solo se c’è una voce italiana', () => {
    const s = fakeSynth([italian]);
    const v = make(s);
    v.speak('a');
    s.spoken[0]!.onerror!({ error: 'synthesis-failed' });
    arrive(s, []);
    expect(v.available!()).toBe(false);
    arrive(s, [italian]);
    expect(v.available!()).toBe(true);
  });

  it('speak che lancia: falsa', () => {
    const s = fakeSynth([italian]);
    s.synth.speak = () => {
      throw new Error('no');
    };
    const v = make(s);
    v.speak('a');
    expect(v.available!()).toBe(false);
  });
});

describe('fine della frase (revisione T-935, 1)', () => {
  const make = (s: ReturnType<typeof fakeSynth>) =>
    createVoice({
      speechSynthesis: s.synth as unknown as SpeechSynthesis,
      Utterance: FakeUtterance as unknown as typeof SpeechSynthesisUtterance,
    });

  it('avvisa quando la voce ha finito davvero, o non parlerà', () => {
    const s = fakeSynth([]);
    const done = vi.fn();
    make(s).speak('a', done);
    s.spoken[0]!.onstart!();
    expect(done).not.toHaveBeenCalled();
    s.spoken[0]!.onend!();
    expect(done).toHaveBeenCalledTimes(1);
    make(s).speak('b', done);
    s.spoken[1]!.onerror!({ error: 'interrupted' });
    expect(done).toHaveBeenCalledTimes(2);
  });

  it('senza voce, o se non parte, avvisa subito', () => {
    const done = vi.fn();
    createVoice({}).speak('a', done);
    const s = fakeSynth([]);
    s.synth.speak = () => {
      throw new Error('no');
    };
    make(s).speak('a', done);
    expect(done).toHaveBeenCalledTimes(2);
  });
});
