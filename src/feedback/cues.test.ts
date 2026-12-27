import { describe, expect, it } from 'vitest';
import type { Catalog, Exercise } from '../domain/model';
import type { EngineEvent } from '../domain/engine/types';
import type { Segment, SegmentKind } from '../domain/compiler';
import {
  DEFAULT_FEEDBACK_SETTINGS,
  VIBRATION_MS,
  cueFor,
  type Cue,
  type FeedbackSettings,
} from './cues';

const ex = (id: string, spokenName: string) => ({ id, spokenName }) as unknown as Exercise;
const catalog: Catalog = { scuot: ex('scuot', 'Scuòt'), squat: ex('squat', 'Squat') };

const seg = (kind: SegmentKind, exerciseId?: string): Segment => ({
  kind,
  durationMs: 1000,
  ...(exerciseId ? { exerciseId } : {}),
  round: 1,
  roundsTotal: 1,
  blockIndex: 0,
  stepIndex: 0,
});
const started = (kind: SegmentKind, exerciseId?: string): EngineEvent => ({
  type: 'SEGMENT_STARTED',
  index: 0,
  segment: seg(kind, exerciseId),
});
const all = DEFAULT_FEEDBACK_SETTINGS;

describe('REQ-AUD-04 impostazioni predefinite', () => {
  it('REQ-AUD-04 tutto attivo di default', () => {
    expect(all).toEqual({ sound: true, voice: true, vibration: true, rhythm: 'last' });
  });
});

describe('REQ-AUD-03 durate di vibrazione', () => {
  it('REQ-AUD-03 short 40, medium 100, long 200', () => {
    expect(VIBRATION_MS).toEqual({ short: 40, medium: 100, long: 200 });
  });
});

describe('REQ-AUD-01/02/03 tabella dei segnali', () => {
  it.each([3, 2, 1] as const)(
    'REQ-AUD-01 COUNTDOWN_SECOND %i: tick + vibrazione breve, nessuna voce',
    (s) => {
      expect(cueFor({ type: 'COUNTDOWN_SECOND', secondsLeft: s }, catalog, all)).toEqual({
        sound: 'tick',
        vibrate: 'short',
      });
    },
  );

  it('REQ-AUD-01 SEGMENT_STARTED exercise: go + vibrazione lunga, nessuna voce', () => {
    expect(cueFor(started('exercise', 'squat'), catalog, all)).toEqual({
      sound: 'go',
      vibrate: 'long',
    });
  });

  it('REQ-AUD-02 SEGMENT_STARTED transition: end + nome parlato dal catalogo + media', () => {
    expect(cueFor(started('transition', 'scuot'), catalog, all)).toEqual({
      sound: 'end',
      speak: 'Scuòt',
      vibrate: 'medium',
    });
  });

  it('REQ-AUD-02 il nome parlato non ha prefissi', () => {
    const cue = cueFor(started('transition', 'squat'), catalog, all);
    expect(cue?.speak).toBe('Squat');
    expect(cue?.speak).not.toMatch(/prossim|ora|next/i);
  });

  it('REQ-AUD-01/02 SEGMENT_STARTED rest: rest + "Riposo" + media', () => {
    expect(cueFor(started('rest', 'squat'), catalog, all)).toEqual({
      sound: 'rest',
      speak: 'Riposo',
      vibrate: 'medium',
    });
  });

  it('REQ-AUD-02 SEGMENT_STARTED countdown: solo la voce del primo esercizio (D-051)', () => {
    expect(cueFor(started('countdown', 'scuot'), catalog, all)).toEqual({ speak: 'Scuòt' });
  });

  it('REQ-AUD-02 transition o countdown senza esercizio o fuori catalogo: niente voce', () => {
    expect(cueFor(started('countdown'), catalog, all)).toBeNull();
    expect(cueFor(started('countdown', 'nope'), catalog, all)).toBeNull();
    expect(cueFor(started('transition'), catalog, all)).toEqual({
      sound: 'end',
      vibrate: 'medium',
    });
    expect(cueFor(started('transition', 'nope'), catalog, all)).toEqual({
      sound: 'end',
      vibrate: 'medium',
    });
  });

  it('REQ-AUD-01/02 FINISHED completed: finish + "Allenamento completato" + lunga', () => {
    expect(cueFor({ type: 'FINISHED', completed: true }, catalog, all)).toEqual({
      sound: 'finish',
      speak: 'Allenamento completato',
      vibrate: 'long',
    });
  });

  it('REQ-AUD-01 FINISHED non completato, PAUSED, RESUMED: nessun segnale', () => {
    expect(cueFor({ type: 'FINISHED', completed: false }, catalog, all)).toBeNull();
    expect(cueFor({ type: 'PAUSED' }, catalog, all)).toBeNull();
    expect(cueFor({ type: 'RESUMED' }, catalog, all)).toBeNull();
  });
});

describe('REQ-AUD-04 filtro delle impostazioni (8 combinazioni)', () => {
  const events: { name: string; event: EngineEvent }[] = [
    { name: 'transition', event: started('transition', 'scuot') },
    { name: 'rest', event: started('rest', 'squat') },
    { name: 'finish', event: { type: 'FINISHED', completed: true } },
  ];
  const full: Record<string, Cue> = {
    transition: { sound: 'end', speak: 'Scuòt', vibrate: 'medium' },
    rest: { sound: 'rest', speak: 'Riposo', vibrate: 'medium' },
    finish: { sound: 'finish', speak: 'Allenamento completato', vibrate: 'long' },
  };

  for (const sound of [true, false]) {
    for (const voice of [true, false]) {
      for (const vibration of [true, false]) {
        const settings: FeedbackSettings = { sound, voice, vibration, rhythm: 'last' };
        for (const { name, event } of events) {
          it(`REQ-AUD-04 ${name} con ${JSON.stringify(settings)}`, () => {
            const f = full[name] as Cue;
            const expected: Cue = {
              ...(sound ? { sound: f.sound as NonNullable<Cue['sound']> } : {}),
              ...(voice ? { speak: f.speak as string } : {}),
              ...(vibration ? { vibrate: f.vibrate as NonNullable<Cue['vibrate']> } : {}),
            };
            const got = cueFor(event, catalog, settings);
            expect(got).toEqual(sound || voice || vibration ? expected : null);
          });
        }
      }
    }
  }

  it('REQ-AUD-04 tick con solo voce attiva: null', () => {
    expect(
      cueFor({ type: 'COUNTDOWN_SECOND', secondsLeft: 3 }, catalog, {
        sound: false,
        voice: true,
        vibration: false,
        rhythm: 'off',
      }),
    ).toBeNull();
  });

  it('REQ-AUD-04 countdown con voce spenta: null', () => {
    expect(
      cueFor(started('countdown', 'scuot'), catalog, {
        sound: true,
        voice: false,
        vibration: true,
        rhythm: 'off',
      }),
    ).toBeNull();
  });
});

describe('D-092: il Coach si spegne', () => {
  it('REQ-COA-02: dice ogni passaggio a tempo', () => {
    expect(cueFor({ type: 'COACH_TIMED' }, catalog, all)).toEqual({
      speak: 'A tempo: non ti conto',
    });
  });

  it('lo dice a voce; con la voce spenta non resta nulla', () => {
    expect(cueFor({ type: 'COACH_OFF' }, catalog, all)).toEqual({ speak: 'Coach spento' });
    expect(cueFor({ type: 'COACH_OFF' }, catalog, { ...all, voice: false })).toBeNull();
  });
});
