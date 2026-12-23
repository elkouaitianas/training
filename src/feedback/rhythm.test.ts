import { describe, expect, it, vi } from 'vitest';
import { CATALOG } from '../content';
import type { Segment } from '../domain/compiler';
import type { FeedbackSettings, Rhythm } from './cues';
import { createFeedback } from './feedback';
import { repWord, type RhythmState } from './rhythm';
import { createSoundPlayer } from './sounds';

const catalog = CATALOG.exercises;

/** Contesto audio che conta i nodi creati. */
function fakeContext() {
  const nodes: string[] = [];
  const param = () => ({ setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  const make = (kind: string) => {
    nodes.push(kind);
    return { gain: param(), frequency: param(), connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
  };
  const ctx = {
    state: 'running',
    currentTime: 10,
    destination: {},
    createGain: () => make('gain'),
    createOscillator: () => make('osc'),
    createBufferSource: () => make('noise'),
    createBiquadFilter: () => make('filter'),
  };
  return { ctx, nodes };
}

const repSet = (exerciseId: string, reps: number): Segment => ({
  kind: 'exercise',
  durationMs: reps * Math.round(catalog[exerciseId]!.secondsPerRep * 1000),
  exerciseId,
  target: { reps },
  round: 1,
  roundsTotal: 1,
  blockIndex: 0,
  stepIndex: 0,
});
const timed: Segment = { ...repSet('squat', 1), target: { seconds: 2 } };

function setup(patch: Partial<FeedbackSettings> = {}) {
  const settings: FeedbackSettings = {
    sound: true,
    voice: true,
    vibration: true,
    rhythm: 'last',
    ...patch,
  };
  const { ctx, nodes } = fakeContext();
  const createContext = vi.fn(() => ctx as unknown as AudioContext);
  const player = createSoundPlayer({ createContext });
  const sound = { ...player, play: vi.fn(player.play) };
  const words: string[] = [];
  const voice = {
    speak: vi.fn((word: string) => void words.push(word)),
    cancel: vi.fn(),
    available: vi.fn(() => true),
  };
  const haptics = { vibrate: vi.fn() };
  const fb = createFeedback({ catalog, getSettings: () => settings, sound, voice, haptics });
  const segment = repSet('squat', 5);
  const at = (elapsedMs: number, more: Partial<RhythmState> = {}) =>
    fb.follow!({ status: 'running', index: 1, segment, elapsedMs, ...more });
  return { fb, settings, sound, voice, haptics, words, at, createContext, nodes };
}

describe('REQ-AUD-06 nessun suono che segue il movimento', () => {
  it.each(['last', 'count', 'off'] as const)(
    '%s: durante le ripetizioni nessun nodo audio, a parte i segnali normali',
    (rhythm) => {
      const s = setup({ rhythm });
      for (let ms = 0; ms <= 12_500; ms += 16) s.at(ms);
      expect(s.createContext).not.toHaveBeenCalled();
      s.fb.handle([{ type: 'SEGMENT_STARTED', index: 1, segment: repSet('squat', 5) }]);
      const signal = s.nodes.length;
      expect(signal).toBeGreaterThan(0);
      s.at(0, { index: 2 });
      s.at(2500, { index: 2 });
      expect(s.nodes).toHaveLength(signal);
    },
  );

  it('niente conto negli esercizi a tempo, in riposo, transizione e conto iniziale', () => {
    const s = setup();
    for (const segment of [
      timed,
      ...(['rest', 'transition', 'countdown'] as const).map((kind) => ({
        ...repSet('squat', 5),
        kind,
      })),
      null,
    ]) {
      s.at(0, { segment });
    }
    expect(s.words).toEqual([]);
  });
});

describe('REQ-AUD-06 voce', () => {
  it('parole sulle ultime tre, Conta su tutte, con ripetizioni brevi solo le ultime tre', () => {
    expect([4, 3, 2, 1].map((left) => repWord('last', left, 2500))).toEqual([
      null,
      'tre',
      'due',
      'ultima',
    ]);
    expect(repWord('count', 12, 1200)).toBe('12');
    expect(repWord('count', 4, 1199)).toBeNull();
    expect(repWord('count', 3, 1199)).toBe('tre');
    expect(repWord('off', 1, 2500)).toBeNull();
  });

  it.each([
    ['last', 5, ['tre', 'due', 'ultima']],
    ['count', 5, ['5', '4', 'tre', 'due', 'ultima']],
    ['last', 2, ['due', 'ultima']],
    ['last', 1, ['ultima']],
  ] as const)('%s su %i ripetizioni: una parola all’inizio di ognuna', (rhythm, reps, said) => {
    const s = setup({ rhythm });
    const segment = repSet('squat', reps);
    for (let ms = 0; ms < segment.durationMs; ms += 16) s.at(ms, { segment });
    expect(s.words).toEqual(said);
  });

  it('parla al confine esatto, come il numero grande', () => {
    const s = setup({ rhythm: 'count' });
    s.at(2499);
    s.at(2499.4);
    expect(s.words).toEqual([]);
    s.at(2499.9);
    expect(s.words).toEqual(['4']);
  });

  it.each([
    ['squat', 500],
    ['calciata-ai-glutei', 300],
  ])('%s, arrivo in ritardo: la parola si dice solo entro %i ms', (id, limit) => {
    const segment = repSet(id, 3);
    const onTime = setup();
    onTime.at(limit, { segment });
    expect(onTime.words).toEqual(['tre']);
    const late = setup();
    late.at(limit + 1, { segment });
    expect(late.words).toEqual([]);
  });
});

describe('REQ-AUD-06 / REQ-RUN-10 pausa, ripresa e interruzioni', () => {
  it.each([0, 100, 600, 1250, 1900, 2400, 2460])(
    'pausa a %i ms: la parola si ferma; alla ripresa non si ripete',
    (ms) => {
      const s = setup({ rhythm: 'count' });
      s.at(0);
      s.at(ms);
      s.at(ms + 10, { status: 'paused' });
      s.at(ms + 10, { status: 'paused' });
      expect(s.voice.cancel).toHaveBeenCalledTimes(1);
      s.at(ms + 10);
      expect(s.words).toEqual(['5']);
    },
  );

  it('salta, tocco, termina, chiusura: la parola si ferma', () => {
    for (const stop of [
      (s: ReturnType<typeof setup>) => s.at(0, { index: 2, segment: timed }),
      (s: ReturnType<typeof setup>) => s.at(100, { status: 'finished' }),
      (s: ReturnType<typeof setup>) => s.fb.stop(),
    ]) {
      const s = setup();
      s.at(0, { segment: repSet('squat', 2) });
      expect(s.words).toEqual(['due']);
      stop(s);
      expect(s.voice.cancel).toHaveBeenCalledTimes(1);
    }
  });

  it('la frase del segnale seguente non viene zittita dal ritmo', () => {
    const s = setup();
    s.at(0, { segment: repSet('squat', 1) });
    const next: Segment = { ...timed, kind: 'rest' };
    s.fb.handle([{ type: 'SEGMENT_STARTED', index: 2, segment: next }]);
    s.at(0, { index: 2, segment: next });
    expect(s.words).toEqual(['ultima', 'Riposo']);
    expect(s.voice.cancel).not.toHaveBeenCalled();
  });

  it('ricomincia: si riparte dall’inizio, con la parola', () => {
    const s = setup({ rhythm: 'count' });
    s.at(0);
    s.at(400);
    s.at(400, { status: 'paused' });
    s.at(0, { status: 'paused' });
    s.at(0);
    expect(s.words).toEqual(['5', '5']);
  });

  it('pausa subito dopo la parola: alla ripresa non si ripete', () => {
    const s = setup();
    const segment = repSet('squat', 2);
    s.at(100, { segment });
    s.at(100, { segment, status: 'paused' });
    s.at(100, { segment });
    expect(s.words).toEqual(['due']);
  });

  it('un segmento nuovo parla anche se il tempo non è tornato indietro', () => {
    const s = setup({ rhythm: 'count' });
    s.at(0);
    s.at(0, { index: 3 });
    expect(s.words).toEqual(['5', '5']);
  });

  it('passare a Come prima durante la parola la ferma', () => {
    const s = setup();
    s.at(0, { segment: repSet('squat', 3) });
    s.settings.rhythm = 'off';
    s.at(16, { segment: repSet('squat', 3) });
    expect(s.voice.cancel).toHaveBeenCalledTimes(1);
  });

  it('al termine esatto e negli ultimi millisecondi non dice nulla', () => {
    for (const ms of [2495, 12_500]) {
      const s = setup();
      s.at(ms);
      expect(s.words).toEqual([]);
    }
  });

  it('REQ-AUD-04: Voce spenta ha effetto immediato; Suoni spenti non la toccano', () => {
    const s = setup({ sound: false });
    const segment = repSet('squat', 3);
    s.at(0, { segment });
    expect(s.words).toEqual(['tre']);
    s.settings.voice = false;
    s.at(32, { segment });
    expect(s.voice.cancel).toHaveBeenCalledTimes(1);
    s.at(2500, { segment });
    expect(s.words).toEqual(['tre']);
  });
});

describe('REQ-AUD-06 / REQ-AUD-01 segnali di oggi', () => {
  const tick = { type: 'COUNTDOWN_SECOND', secondsLeft: 3 } as const;
  const start = (segment: Segment) => ({ type: 'SEGMENT_STARTED', index: 1, segment }) as const;

  it.each(['last', 'count'] as const)(
    '%s: nelle serie a ripetizioni i colpi 3-2-1 non suonano, vibrazione sì',
    (rhythm) => {
      const s = setup({ rhythm });
      s.fb.handle([start(repSet('squat', 5)), tick]);
      expect(s.sound.play.mock.calls).toEqual([['go']]);
      expect(s.haptics.vibrate.mock.calls).toEqual([['long'], ['short']]);
    },
  );

  it.each<[string, Partial<FeedbackSettings> & { rhythm?: Rhythm }, boolean, Segment]>([
    ['Voce spenta', { voice: false }, true, repSet('squat', 5)],
    ['voce non disponibile', {}, false, repSet('squat', 5)],
    ['Come prima', { rhythm: 'off' }, true, repSet('squat', 5)],
    ['esercizio a tempo', {}, true, timed],
    ['riposo', {}, true, { ...repSet('squat', 5), kind: 'rest' }],
  ])('%s: i colpi restano', (_, patch, available, segment) => {
    const s = setup(patch);
    s.voice.available.mockReturnValue(available);
    s.fb.handle([start(segment), tick]);
    expect(s.sound.play).toHaveBeenLastCalledWith('tick');
  });

  it('Come prima: nessuna chiamata a audio o voce oltre a quelle di oggi', () => {
    const s = setup({ rhythm: 'off' });
    for (const ms of [0, 16, 2500, 10_000]) s.at(ms);
    s.at(10_000, { status: 'paused' });
    expect(s.createContext).not.toHaveBeenCalled();
    expect(s.voice.speak).not.toHaveBeenCalled();
    expect(s.voice.cancel).not.toHaveBeenCalled();
  });
});
