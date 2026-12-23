import { describe, expect, it, vi } from 'vitest';
import { CATALOG } from '../content';
import type { Segment } from '../domain/compiler';
import type { FeedbackSettings, Rhythm } from './cues';
import { createFeedback } from './feedback';
import { heightCurve, repWord, waveBase, type RhythmState } from './rhythm';
import { createSoundPlayer } from './sounds';
import { createVoice } from './voice';

const catalog = CATALOG.exercises;
const usable = Object.values(catalog).filter((e) => e.measure !== 'time');

interface Param {
  calls: [string, ...unknown[]][];
  values: number[];
}
function param() {
  const p: Param & Record<string, unknown> = { calls: [], values: [], value: 0 };
  for (const name of [
    'setValueAtTime',
    'linearRampToValueAtTime',
    'exponentialRampToValueAtTime',
    'setValueCurveAtTime',
  ]) {
    p[name] = (value: number | Float32Array, ...rest: number[]) => {
      p.calls.push([name, value, ...rest]);
      p.values.push(...(typeof value === 'number' ? [value] : value));
    };
  }
  return p;
}

interface Node {
  kind: 'osc' | 'gain' | 'noise' | 'filter';
  type?: string;
  gain: ReturnType<typeof param>;
  frequency: ReturnType<typeof param>;
  Q: { value: number };
  buffer: unknown;
  starts: number[];
  stops: number[];
  connect: (to: unknown) => void;
  start: (t: number) => void;
  stop: (t: number) => void;
}

function fakeContext() {
  const nodes: Node[] = [];
  const make = (kind: Node['kind']) => {
    const node: Node = {
      kind,
      gain: param(),
      frequency: param(),
      Q: { value: 0 },
      buffer: null,
      starts: [],
      stops: [],
      connect: () => undefined,
      start: (t) => void node.starts.push(t),
      stop: (t) => void node.stops.push(t),
    };
    nodes.push(node);
    return node;
  };
  const ctx = {
    state: 'running',
    currentTime: 10,
    sampleRate: 8000,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    createGain: () => make('gain'),
    createOscillator: () => make('osc'),
    createBufferSource: () => make('noise'),
    createBiquadFilter: () => make('filter'),
    createBuffer: (_: number, length: number) => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
  };
  return { ctx, nodes, sources: () => nodes.filter((n) => n.kind === 'osc' || n.kind === 'noise') };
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
    rhythm: 'wave',
    ...patch,
  };
  const audio = fakeContext();
  const createContext = vi.fn(() => audio.ctx as unknown as AudioContext);
  const player = createSoundPlayer({ createContext });
  const sound = { ...player, play: vi.fn() };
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
  return { fb, settings, sound, voice, haptics, words, at, createContext, ...audio };
}

/** Tutti i sorgenti sono fermi entro 100 ms da adesso, con il volume portato a zero. */
function expectSilent(s: ReturnType<typeof setup>) {
  for (const source of s.sources()) {
    expect(Math.min(...source.stops)).toBeLessThanOrEqual(s.ctx.currentTime + 0.1);
  }
  const masters = s.nodes.filter((n) => n.kind === 'gain' && n.gain.calls[0]?.[1] === 1);
  expect(masters.length).toBeGreaterThan(0);
  for (const master of masters) {
    expect(master.gain.calls[1]).toEqual([
      'linearRampToValueAtTime',
      0,
      expect.closeTo(s.ctx.currentTime + 0.05),
    ]);
  }
}

describe('REQ-AUD-06 direzione ricavata dalle pose', () => {
  // 1 = la ripetizione parte dall'alto, 0 = dal basso (tabella nel report T-921).
  const startsHigh = new Set([
    'flessioni',
    'flessioni-sulle-ginocchia',
    'flessioni-a-piramide',
    'squat',
    'affondi',
    'flessioni-lente-in-discesa',
    'flessioni-in-avanti',
    'affondi-sul-posto',
    'squat-del-gambero',
    'stacco-su-una-gamba',
    'camminata-dei-talloni',
    'sollevamento-gambe',
    'dead-bug',
    'skip-alto',
    'calciata-ai-glutei',
    'bruco',
    'cane-a-testa-in-giu',
    'burpee-a-passi',
  ]);

  it.each(usable.map((e) => [e.id, e] as const))('%s', (id, exercise) => {
    for (let rep = 0; rep < exercise.animation.repsPerCycle; rep++) {
      const curve = heightCurve(exercise.animation, rep);
      expect(Math.min(...curve)).toBe(0);
      expect(Math.max(...curve)).toBe(1);
      expect(curve[0]! > 0.5).toBe(startsHigh.has(id));
    }
  });

  it('squat scende e risale; ponte e crunch partono dalla nota grave', () => {
    const squat = heightCurve(catalog.squat!.animation, 0);
    expect([squat[0], squat[32], squat[64]]).toEqual([1, 0, 1]);
    for (const id of ['ponte-glutei', 'crunch']) {
      const curve = heightCurve(catalog[id]!.animation, 0);
      expect([curve[0], curve[32], curve[64]]).toEqual([0, 1, 0]);
    }
  });

  it.each([
    [6, 'busto'],
    [3, 'figura intera'],
  ])('busto che sale di %i unità mentre le gambe scendono: conta %s', (rise) => {
    // La testa sale di `rise`; le gambe passano da in alto a in basso.
    const pose = (head: number, leg: number) => ({
      ...catalog.squat!.animation.poses['up']!,
      hip: [0, 90] as const,
      torso: 0,
      head,
      legN: { fk: [leg, leg] as const },
      legF: { fk: [leg, leg] as const },
    });
    const curve = heightCurve(
      {
        poses: { a: pose(0, 90), b: pose((Math.asin(rise / 19.5) * 180) / Math.PI, -90) },
        cycle: [
          { pose: 'a', hold: 0 },
          { pose: 'b', hold: 0 },
        ],
        repsPerCycle: 1,
        mat: false,
        focus: [],
      },
      0,
    );
    expect(curve[32]).toBe(rise > 4 ? 1 : 0);
  });

  it('con due ripetizioni per ciclo ogni ripetizione ha il suo andamento', () => {
    const { animation } = catalog.bicicletta!;
    expect(heightCurve(animation, 0)).not.toEqual(heightCurve(animation, 1));
    expect(heightCurve(animation, 2)).toEqual(heightCurve(animation, 0));
  });
});

describe('REQ-AUD-06 suoni', () => {
  it('Onda: nota e armonica seguono il corpo, grave in basso', () => {
    const s = setup();
    s.at(0);
    const [note, harmonic] = s.sources().map((n) => n.frequency.values);
    expect(note![0]).toBeCloseTo(392, 0);
    expect(note![32]).toBeCloseTo(392 * 2 ** -0.75, 0);
    expect(harmonic![32]).toBeCloseTo(2 * note![32]!, 3);
    // L’armonica è un quarto della nota.
    expect(s.nodes.filter((n) => Number(n.gain.value) === 0.25)).toHaveLength(1);
    expect(s.sources().map((n) => n.type)).toEqual(['triangle', 'triangle']);
  });

  it('Onda: in tutto il catalogo, fino a 40 ripetizioni, note tra 200 e 1000 Hz e volume ≤ 0,5', () => {
    for (const exercise of usable) {
      for (const reps of [1, 2, 8, 30, 40]) {
        const s = setup({ voice: false });
        const segment = repSet(exercise.id, reps);
        for (const rep of [0, 1, reps - 1].filter((r) => r < reps)) {
          s.at((rep * segment.durationMs) / reps, { segment });
        }
        const notes = s.sources().filter((_, i) => i % 2 === 0);
        for (const note of notes) {
          expect(Math.min(...note.frequency.values)).toBeGreaterThanOrEqual(200);
          expect(Math.max(...note.frequency.values)).toBeLessThanOrEqual(1000);
        }
        for (const gain of s.nodes.filter((n) => n.gain.calls[1]?.[0] !== undefined)) {
          if (gain.gain.calls[1]![0] === 'setValueCurveAtTime') {
            expect(Math.max(...gain.gain.values) * 1.25).toBeLessThanOrEqual(0.5);
          }
        }
      }
    }
  });

  it('Onda: ogni ripetizione parte più acuta, al massimo un’ottava in tutta la serie', () => {
    expect(waveBase(1, 8)).toBeCloseTo(392 * 2 ** (1 / 12));
    expect(waveBase(29, 30)).toBeCloseTo(784);
    expect(waveBase(12, 13)).toBeCloseTo(784);
    expect(waveBase(0, 1)).toBe(392);
  });

  it('il volume segue il movimento: parte e finisce a zero, muto nelle pause', () => {
    const s = setup();
    s.at(0);
    const curve = s.nodes.find((n) => n.gain.calls[1]?.[0] === 'setValueCurveAtTime')!;
    const values = curve.gain.calls[1]![1] as Float32Array;
    expect(values[0]).toBe(0);
    expect(values[64]).toBe(0);
    expect(values[2]).toBe(0);
    expect(Math.min(...values)).toBe(0);
    expect(Math.max(...values)).toBeCloseTo(0.34);
  });

  it('Respiro: inspira (filtro alto) quando scende, espira quando sale', () => {
    for (const id of ['squat', 'ponte-glutei']) {
      const s = setup({ rhythm: 'breath' });
      s.at(0, { segment: repSet(id, 5) });
      const band = s.nodes.find((n) => n.kind === 'filter')!.frequency.values;
      const [down, up] = id === 'squat' ? [16, 48] : [48, 16];
      expect(band[down]).toBeGreaterThanOrEqual(1500);
      expect(band[up]).toBeLessThanOrEqual(900);
      // Da fermo, prima di partire: il soffio della prima fase.
      expect(band[0]! >= 1500).toBe(id === 'squat');
      const gain = s.nodes.find((n) => n.gain.calls[1]?.[0] === 'setValueCurveAtTime')!;
      expect(Math.max(...gain.gain.values)).toBeCloseTo(0.5);
    }
  });

  it('Battito: colpo grave in basso e acuto in alto, nell’ordine del movimento', () => {
    for (const [id, pitches] of [
      ['squat', [330, 660]],
      ['ponte-glutei', [660, 330]],
    ] as const) {
      const s = setup({ rhythm: 'beat' });
      const segment = repSet(id, 5);
      s.at(0, { segment });
      const hits = s.sources();
      expect(hits.map((n) => n.frequency.values[0])).toEqual(pitches);
      const T = segment.durationMs / 5000;
      const [first, second] = hits.map((n) => n.starts[0]! - 10);
      expect(first).toBeGreaterThan(0.2 * T);
      expect(first).toBeLessThan(0.55 * T);
      expect(second).toBeGreaterThan(first!);
      expect(second).toBeLessThanOrEqual(0.93 * T + 0.001);
      for (const hit of hits) expect(Math.max(...hit.stops) - 10).toBeLessThanOrEqual(T);
    }
  });

  it('Battito: due colpi per ogni esercizio, dentro la ripetizione', () => {
    for (const exercise of usable) {
      const s = setup({ rhythm: 'beat' });
      const segment = repSet(exercise.id, 3);
      s.at(0, { segment });
      s.at(segment.durationMs / 3, { segment });
      expect(s.sources(), exercise.id).toHaveLength(4);
      for (const hit of s.sources()) {
        expect(Math.max(...hit.stops) - 10).toBeLessThanOrEqual(segment.durationMs / 3000 + 0.021);
      }
    }
  });

  it('Battito: ripreso dopo il primo colpo suona solo il secondo', () => {
    const s = setup({ rhythm: 'beat' });
    s.at(1900);
    expect(s.sources()).toHaveLength(1);
  });

  it('Conta e Come prima non creano suoni', () => {
    for (const rhythm of ['count', 'off'] as const) {
      const s = setup({ rhythm });
      s.at(0);
      expect(s.nodes).toHaveLength(0);
    }
  });

  it('niente ritmo negli esercizi a tempo, in riposo, transizione e conto iniziale', () => {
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
    expect(s.nodes).toHaveLength(0);
    expect(s.words).toEqual([]);
  });
});

describe('REQ-AUD-06 voce', () => {
  it('parole sulle ultime tre, Conta su tutte, con ripetizioni brevi solo le ultime tre', () => {
    for (const rhythm of ['wave', 'breath', 'beat'] as const) {
      expect([4, 3, 2, 1].map((left) => repWord(rhythm, left, 2500))).toEqual([
        null,
        'tre',
        'due',
        'ultima',
      ]);
    }
    expect(repWord('count', 12, 1200)).toBe('12');
    expect(repWord('count', 4, 1199)).toBeNull();
    expect(repWord('count', 3, 1199)).toBe('tre');
    expect(repWord('off', 1, 2500)).toBeNull();
  });

  it.each([
    ['wave', 5, ['tre', 'due', 'ultima']],
    ['count', 5, ['5', '4', 'tre', 'due', 'ultima']],
    ['wave', 2, ['due', 'ultima']],
    ['wave', 1, ['ultima']],
  ] as const)('%s su %i ripetizioni: una parola all’inizio di ognuna', (rhythm, reps, said) => {
    const s = setup({ rhythm });
    const segment = repSet('squat', reps);
    for (let ms = 0; ms < segment.durationMs; ms += 16) s.at(ms, { segment });
    expect(s.words).toEqual(said);
  });

  it('parla al confine esatto, come il numero grande', () => {
    const s = setup({ rhythm: 'count' });
    s.at(2499);
    expect(s.words).toEqual([]);
    s.at(2499.9);
    expect(s.words).toEqual(['4']);
  });
});

describe('REQ-AUD-06 / REQ-RUN-10 pausa, ripresa e interruzioni', () => {
  it.each([0, 100, 600, 1250, 1900, 2400, 2460])(
    'pausa a %i ms: tutto fermo entro 100 ms; la ripresa riparte dallo stesso punto',
    (ms) => {
      for (const rhythm of ['wave', 'breath', 'beat'] as const) {
        const s = setup({ rhythm });
        s.at(ms);
        const before = s.sources().length;
        s.ctx.currentTime += 0.01;
        s.at(ms + 10, { status: 'paused' });
        if (before) expectSilent(s);
        s.ctx.currentTime += 30;
        s.words.length = 0;
        s.at(ms + 10);
        const resumed = s.sources().slice(before);
        const rest = 2.5 - (ms + 10) / 1000;
        if (rest >= 0.05 && rhythm !== 'beat') {
          expect(resumed.length).toBeGreaterThan(0);
          for (const source of resumed) {
            expect(source.starts).toEqual([s.ctx.currentTime]);
            expect(source.stops[0]).toBeCloseTo(s.ctx.currentTime + rest);
          }
        }
        expect(s.words).toEqual([]);
      }
    },
  );

  it('ripresa a metà: la curva riparte dal punto della ripetizione', () => {
    const s = setup();
    s.at(1250);
    const [note] = s.sources();
    expect(note!.frequency.values[0]).toBeCloseTo(392 * 2 ** -0.75, 0);
    expect(note!.frequency.values[64]).toBeCloseTo(392, 0);
  });

  it('finché lo scarto è piccolo non riprogramma; oltre 60 ms sì', () => {
    const s = setup();
    s.at(100);
    s.ctx.currentTime += 0.1;
    s.at(250);
    expect(s.sources()).toHaveLength(2);
    s.ctx.currentTime += 0.1;
    s.at(420);
    expect(s.sources()).toHaveLength(4);
  });

  it('salta, tocco, termina, chiusura: suono e parola si fermano', () => {
    for (const stop of [
      (s: ReturnType<typeof setup>) => s.at(0, { index: 2, segment: timed }),
      (s: ReturnType<typeof setup>) => s.at(100, { status: 'finished' }),
      (s: ReturnType<typeof setup>) => s.fb.stop(),
    ]) {
      const s = setup({ rhythm: 'wave' });
      s.at(0, { segment: repSet('squat', 2) });
      expect(s.words).toEqual(['due']);
      stop(s);
      expectSilent(s);
      expect(s.voice.cancel).toHaveBeenCalled();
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

  it('negli ultimi millisecondi e al termine esatto non programma nulla di nuovo', () => {
    for (const ms of [2495, 12_500]) {
      const s = setup();
      s.at(ms);
      expect(s.sources()).toHaveLength(0);
      expect(s.words).toEqual([]);
    }
  });

  it('REQ-AUD-04: Suoni e Voce spenti hanno effetto immediato', () => {
    const s = setup();
    s.at(0, { segment: repSet('squat', 3) });
    s.settings.sound = false;
    s.at(16, { segment: repSet('squat', 3) });
    expectSilent(s);
    s.settings.voice = false;
    s.at(32, { segment: repSet('squat', 3) });
    expect(s.voice.cancel).toHaveBeenCalledTimes(1);
    s.at(2500, { segment: repSet('squat', 3) });
    expect(s.words).toEqual(['tre']);
    expect(s.sources()).toHaveLength(2);
  });

  it('audio sospeso: nessun suono, si chiede la ripresa', () => {
    const s = setup();
    s.ctx.state = 'suspended';
    s.at(0);
    expect(s.nodes).toHaveLength(0);
    expect(s.ctx.resume).toHaveBeenCalled();
  });

  it('un errore audio non esce dal ritmo e la voce continua', () => {
    const s = setup();
    s.ctx.createOscillator = () => {
      throw new Error('rotto');
    };
    expect(() => s.at(0, { segment: repSet('squat', 1) })).not.toThrow();
    expect(s.words).toEqual(['ultima']);
  });
});

describe('REQ-AUD-06 / REQ-AUD-01 segnali di oggi', () => {
  const tick = { type: 'COUNTDOWN_SECOND', secondsLeft: 3 } as const;
  const start = (segment: Segment) => ({ type: 'SEGMENT_STARTED', index: 1, segment }) as const;

  it.each(['wave', 'breath', 'beat', 'count'] as const)(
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

describe('voce disponibile', () => {
  it('REQ-AUD-06: falsa senza sintesi o dopo un errore', () => {
    const Utterance = class {} as unknown as typeof SpeechSynthesisUtterance;
    expect(createVoice().available!()).toBe(false);
    let fail = true;
    const speechSynthesis = {
      getVoices: () => [],
      cancel: () => undefined,
      speak: () => {
        if (fail) throw new Error('no');
      },
    } as unknown as SpeechSynthesis;
    const voice = createVoice({ speechSynthesis, Utterance });
    expect(voice.available!()).toBe(true);
    voice.speak('a');
    expect(voice.available!()).toBe(false);
    fail = false;
    voice.speak('a');
    expect(voice.available!()).toBe(true);
  });
});
