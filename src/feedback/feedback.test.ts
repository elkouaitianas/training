import { describe, expect, it, vi } from 'vitest';
import type { Catalog, Exercise } from '../domain/model';
import type { EngineEvent } from '../domain/engine/types';
import type { Segment } from '../domain/compiler';
import { DEFAULT_FEEDBACK_SETTINGS, type FeedbackSettings } from './cues';
import { createFeedback } from './feedback';

const catalog: Catalog = {
  scuot: { id: 'scuot', spokenName: 'Scuòt' } as unknown as Exercise,
};
const seg = (kind: Segment['kind']): Segment => ({
  kind,
  durationMs: 1,
  exerciseId: 'scuot',
  round: 1,
  roundsTotal: 1,
  blockIndex: 0,
  stepIndex: 0,
});

function setup(settings: () => FeedbackSettings = () => DEFAULT_FEEDBACK_SETTINGS) {
  const log: string[] = [];
  const sound = {
    unlock: vi.fn(() => Promise.resolve()),
    play: vi.fn((id: string) => void log.push(`sound:${id}`)),
  };
  const voice = {
    speak: vi.fn((t: string) => void log.push(`voice:${t}`)),
    cancel: vi.fn(),
  };
  const haptics = { vibrate: vi.fn((id: string) => void log.push(`vib:${id}`)) };
  const fb = createFeedback({
    catalog,
    getSettings: settings,
    sound,
    voice,
    haptics,
  } as Parameters<typeof createFeedback>[0]);
  return { fb, sound, voice, haptics, log };
}

describe('REQ-AUD-01..04 orchestrazione del feedback', () => {
  it('REQ-AUD-02 transition: suono, voce col nome del catalogo, vibrazione', () => {
    const { fb, log } = setup();
    fb.handle([{ type: 'SEGMENT_STARTED', index: 1, segment: seg('transition') }]);
    expect(log).toEqual(['sound:end', 'voice:Scuòt', 'vib:medium']);
  });

  it('REQ-AUD-01 gli eventi sono eseguiti nell’ordine', () => {
    const { fb, log } = setup();
    const events: EngineEvent[] = [
      { type: 'COUNTDOWN_SECOND', secondsLeft: 1 },
      { type: 'SEGMENT_STARTED', index: 1, segment: seg('exercise') },
      { type: 'PAUSED' },
      { type: 'FINISHED', completed: true },
    ];
    fb.handle(events);
    expect(log).toEqual([
      'sound:tick',
      'vib:short',
      'sound:go',
      'vib:long',
      'sound:finish',
      'voice:Allenamento completato',
      'vib:long',
    ]);
  });

  it('REQ-AUD-04 le impostazioni sono lette a ogni evento (effetto immediato)', () => {
    const s: FeedbackSettings = { sound: true, voice: true, vibration: true, rhythm: 'off' };
    const { fb, log } = setup(() => s);
    const tick: EngineEvent = { type: 'COUNTDOWN_SECOND', secondsLeft: 3 };
    fb.handle([tick]);
    s.sound = false;
    fb.handle([tick]);
    s.vibration = false;
    fb.handle([tick]);
    expect(log).toEqual(['sound:tick', 'vib:short', 'vib:short']);
  });

  it('REQ-AUD-04 getSettings con oggetto nuovo a ogni chiamata, letto una volta per evento anche nella stessa handle', () => {
    const seq: FeedbackSettings[] = [
      { sound: true, voice: true, vibration: true, rhythm: 'off' },
      { sound: false, voice: true, vibration: true, rhythm: 'off' },
      { sound: true, voice: false, vibration: false, rhythm: 'off' },
    ];
    let n = 0;
    const getSettings = vi.fn(() => ({ ...seq[n++]! }));
    const { fb, log } = setup(getSettings);
    expect(getSettings).not.toHaveBeenCalled();
    const tick: EngineEvent = { type: 'COUNTDOWN_SECOND', secondsLeft: 2 };
    fb.handle([tick, tick, tick]);
    expect(getSettings).toHaveBeenCalledTimes(3);
    expect(log).toEqual(['sound:tick', 'vib:short', 'vib:short', 'sound:tick']);
  });

  it('REQ-AUD-04 tutto spento: nessuna chiamata', () => {
    const { fb, sound, voice, haptics } = setup(() => ({
      sound: false,
      voice: false,
      vibration: false,
      rhythm: 'off',
    }));
    fb.handle([{ type: 'FINISHED', completed: true }]);
    expect(sound.play).not.toHaveBeenCalled();
    expect(voice.speak).not.toHaveBeenCalled();
    expect(haptics.vibrate).not.toHaveBeenCalled();
  });

  it('REQ-AUD-01 unlock inoltra al suono', async () => {
    const { fb, sound } = setup();
    await fb.unlock();
    expect(sound.unlock).toHaveBeenCalledTimes(1);
  });

  it('REQ-AUD-02 stop annulla la voce', () => {
    const { fb, voice } = setup();
    fb.stop();
    expect(voice.cancel).toHaveBeenCalledTimes(1);
  });

  it('REQ-AUD-04 senza dipendenze usa le implementazioni di sistema senza errori', async () => {
    const fb = createFeedback({ catalog, getSettings: () => DEFAULT_FEEDBACK_SETTINGS });
    await expect(fb.unlock()).resolves.toBeUndefined();
    expect(() =>
      fb.handle([
        { type: 'COUNTDOWN_SECOND', secondsLeft: 2 },
        { type: 'FINISHED', completed: true },
      ]),
    ).not.toThrow();
    expect(() => fb.stop()).not.toThrow();
  });
});
