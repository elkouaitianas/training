// I segnali del Coach (T-935): che cosa tace, che cosa si aggiunge, conto di ogni ripetizione.
import { describe, expect, it, vi } from 'vitest';
import { CATALOG } from '../content';
import type { Segment, SegmentKind } from '../domain/compiler';
import type { EngineEvent } from '../domain/engine/types';
import { cueFor, DEFAULT_FEEDBACK_SETTINGS, filterCue, type CueContext } from './cues';
import { createFeedback } from './feedback';

const catalog = CATALOG.exercises;
const all = DEFAULT_FEEDBACK_SETTINGS;
const segment = (kind: SegmentKind): Segment => ({
  kind,
  durationMs: 9000,
  exerciseId: 'squat',
  target: { reps: 3 },
  round: 1,
  roundsTotal: 1,
  blockIndex: 0,
  stepIndex: 0,
});
const started = (kind: SegmentKind): EngineEvent => ({
  type: 'SEGMENT_STARTED',
  index: 0,
  segment: segment(kind),
});
const cue = (event: EngineEvent, context?: CueContext) =>
  cueFor(event, catalog, all, false, context);

describe('cueFor con il Coach (T-935)', () => {
  it('serie in attesa del via: nessun segnale di inizio', () => {
    expect(cue(started('exercise'), { waiting: true })).toBeNull();
    expect(cue(started('rest'), { waiting: true })).toMatchObject({
      sound: 'rest',
      speak: 'Riposo',
    });
    expect(cue(started('exercise'))).toEqual({ sound: 'go', vibrate: 'long' });
    expect(cue({ type: 'COACH_TIMED' } as EngineEvent, { waiting: true })).toEqual({
      speak: 'A tempo: non ti conto',
    });
  });

  it('esercizio non contato: lo dice dopo il nome, non dopo "Riposo"', () => {
    const context = { untracked: true };
    expect(cue(started('transition'), context)?.speak).toBe('Scuòt. A tempo: non ti conto');
    expect(cue(started('countdown'), context)?.speak).toBe('Scuòt. A tempo: non ti conto');
    expect(cue(started('rest'), context)?.speak).toBe('Riposo');
    expect(cue(started('exercise'), context)?.speak).toBeUndefined();
    expect(cue(started('transition'))?.speak).toBe('Scuòt');
  });

  it('filterCue rispetta le impostazioni', () => {
    const raw = { sound: 'go', speak: 'Via', vibrate: 'long' } as const;
    expect(filterCue(raw, all)).toEqual(raw);
    expect(filterCue(raw, { ...all, sound: false, vibration: false })).toEqual({ speak: 'Via' });
    expect(filterCue(raw, { ...all, sound: false, vibration: false, voice: false })).toBeNull();
  });
});

describe('feedback.cue e conto della serie contata (REQ-COA-03)', () => {
  function setup(settings = all) {
    const sound = { play: vi.fn(), unlock: () => Promise.resolve() };
    const haptics = { vibrate: vi.fn() };
    const voice = { speak: vi.fn(), cancel: vi.fn() };
    const feedback = createFeedback({
      catalog,
      getSettings: () => settings,
      sound,
      haptics,
      voice,
    });
    const follow = (elapsedMs: number, reps = 10, counted = true, durationMs = reps * 500) =>
      feedback.follow!({
        status: 'running',
        index: 1,
        segment: { ...segment('exercise'), durationMs, target: { reps } },
        elapsedMs,
        counted,
      });
    return { feedback, sound, haptics, voice, follow };
  }

  it('suona, parla e vibra come le impostazioni', () => {
    const h = setup();
    h.feedback.cue!({ sound: 'go', speak: 'Via', vibrate: 'long' });
    expect(h.sound.play).toHaveBeenCalledWith('go');
    expect(h.voice.speak).toHaveBeenCalledWith('Via');
    expect(h.haptics.vibrate).toHaveBeenCalledWith('long');
    const mute = setup({ ...all, sound: false, voice: false, vibration: false });
    mute.feedback.cue!({ sound: 'go', speak: 'Via', vibrate: 'long' });
    expect(mute.sound.play).not.toHaveBeenCalled();
    expect(mute.voice.speak).not.toHaveBeenCalled();
    expect(mute.haptics.vibrate).not.toHaveBeenCalled();
  });

  it('una frase del Coach non è interrotta dal conto', () => {
    const h = setup();
    h.follow(500);
    h.feedback.cue!({ speak: 'Spostati a sinistra.' });
    h.voice.cancel.mockClear();
    h.feedback.follow!({ status: 'running', index: 1, segment: null, elapsedMs: 0 });
    expect(h.voice.cancel).not.toHaveBeenCalled();
  });

  it.each(['off', 'last', 'count'] as const)(
    'contata, scelta "%s": dice ogni ripetizione, anche veloce, non il totale al via',
    (rhythm) => {
      const h = setup({ ...all, rhythm });
      h.follow(0);
      expect(h.voice.speak).not.toHaveBeenCalled();
      for (let done = 1; done < 10; done++) h.follow(done * 500);
      expect(h.voice.speak.mock.calls.flat()).toEqual([
        '9',
        '8',
        '7',
        '6',
        '5',
        '4',
        'tre',
        'due',
        'ultima',
      ]);
    },
  );

  it('contata con la voce spenta: zitta', () => {
    const h = setup({ ...all, voice: false });
    h.follow(500);
    expect(h.voice.speak).not.toHaveBeenCalled();
  });

  it('non contata: resta la scelta delle impostazioni, anche al via', () => {
    const h = setup({ ...all, rhythm: 'count' });
    h.follow(0, 3, false, 9000);
    expect(h.voice.speak).toHaveBeenCalledWith('tre');
    const off = setup({ ...all, rhythm: 'off' });
    off.follow(500, 3, false, 9000);
    expect(off.voice.speak).not.toHaveBeenCalled();
  });
});

describe('feedback.cue avvisa a fine frase (revisione T-935, 1)', () => {
  const make = (voiceOn: boolean) => {
    const voice = { speak: vi.fn(), cancel: vi.fn() };
    const feedback = createFeedback({
      catalog,
      getSettings: () => ({ ...all, voice: voiceOn }),
      sound: { play: vi.fn(), unlock: () => Promise.resolve() },
      haptics: { vibrate: vi.fn() },
      voice,
    });
    return { feedback, voice };
  };

  it('passa l’avviso alla voce', () => {
    const { feedback, voice } = make(true);
    const done = vi.fn();
    feedback.cue!({ speak: 'a' }, done);
    expect(voice.speak).toHaveBeenCalledWith('a', done);
    expect(done).not.toHaveBeenCalled();
  });

  it('senza niente da dire avvisa subito', () => {
    const done = vi.fn();
    make(false).feedback.cue!({ speak: 'a' }, done);
    make(false).feedback.cue!({ speak: 'a', sound: 'go' }, done);
    make(true).feedback.cue!({ sound: 'go' }, done);
    expect(done).toHaveBeenCalledTimes(3);
  });
});
