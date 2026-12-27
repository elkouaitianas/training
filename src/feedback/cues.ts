import type { Catalog } from '../domain/model';
import type { EngineEvent } from '../domain/engine/types';

export type SoundId = 'tick' | 'go' | 'end' | 'rest' | 'finish';
export type VibrationId = 'short' | 'medium' | 'long';
export interface Cue {
  sound?: SoundId;
  speak?: string;
  vibrate?: VibrationId;
}
/** Conto delle ripetizioni (REQ-AUD-06): Ultime tre, Conta, Come prima. */
export const RHYTHMS = ['last', 'count', 'off'] as const;
export type Rhythm = (typeof RHYTHMS)[number];

export interface FeedbackSettings {
  rhythm: Rhythm;
  sound: boolean;
  voice: boolean;
  vibration: boolean;
}

/** Tutto attivo di default (REQ-AUD-04). */
export const DEFAULT_FEEDBACK_SETTINGS: FeedbackSettings = {
  sound: true,
  voice: true,
  vibration: true,
  rhythm: 'last',
};

export const VIBRATION_MS: Record<VibrationId, number> = {
  short: 40,
  medium: 100,
  long: 200,
};

/** Che cosa sa chi chiama oltre all'evento (Coach). */
export interface CueContext {
  /** La serie aspetta il "pronto": il segnale di inizio arriverà al via, non ora. */
  waiting?: boolean;
  /** L'esercizio annunciato non sarà contato (Coach acceso). */
  untracked?: boolean;
}

export const TIMED_PHRASE = 'A tempo: non ti conto';

/** Toglie i canali disattivati; `null` se non resta nulla. */
export function filterCue(raw: Cue, settings: FeedbackSettings): Cue | null {
  const cue: Cue = {};
  if (settings.sound && raw.sound) cue.sound = raw.sound;
  if (settings.voice && raw.speak) cue.speak = raw.speak;
  if (settings.vibration && raw.vibrate) cue.vibrate = raw.vibrate;
  return cue.sound || cue.speak || cue.vibrate ? cue : null;
}

/** Tabella unica dei segnali (TECHNICAL_ARCHITECTURE §9), prima del filtro delle impostazioni. */
function rawCue(event: EngineEvent, catalog: Catalog): Cue | null {
  switch (event.type) {
    case 'COUNTDOWN_SECOND':
      return { sound: 'tick', vibrate: 'short' };
    case 'SEGMENT_STARTED': {
      const { segment } = event;
      switch (segment.kind) {
        case 'exercise':
          return { sound: 'go', vibrate: 'long' };
        case 'transition': {
          const speak = spokenNameOf(segment.exerciseId, catalog);
          return { sound: 'end', vibrate: 'medium', ...(speak ? { speak } : {}) };
        }
        case 'rest':
          return { sound: 'rest', speak: 'Riposo', vibrate: 'medium' };
        case 'countdown': {
          const speak = spokenNameOf(segment.exerciseId, catalog);
          return speak ? { speak } : null;
        }
      }
      return null;
    }
    case 'FINISHED':
      return event.completed
        ? { sound: 'finish', speak: 'Allenamento completato', vibrate: 'long' }
        : null;
    case 'COACH_TIMED':
      return { speak: TIMED_PHRASE };
    case 'COACH_OFF':
      return { speak: 'Coach spento' };
    case 'PAUSED':
    case 'RESUMED':
      return null;
  }
}

function spokenNameOf(exerciseId: string | undefined, catalog: Catalog): string | undefined {
  if (exerciseId === undefined) return undefined;
  return catalog[exerciseId]?.spokenName;
}

/** Segnale per un evento, con i canali disattivati tolti; `null` se non resta nulla. */
export function cueFor(
  event: EngineEvent,
  catalog: Catalog,
  settings: FeedbackSettings,
  /** Serie a ripetizioni con la voce disponibile: la voce può sostituire i colpi 3-2-1. */
  voiceCounts = false,
  context: CueContext = {},
): Cue | null {
  const raw = rawCue(event, catalog);
  if (!raw) return null;
  if (event.type === 'SEGMENT_STARTED') {
    if (context.waiting && event.segment.kind === 'exercise') return null;
    if (context.untracked && raw.speak && event.segment.kind !== 'rest') {
      raw.speak = `${raw.speak}. ${TIMED_PHRASE}`;
    }
  }
  const replaced =
    voiceCounts && event.type === 'COUNTDOWN_SECOND' && settings.voice && settings.rhythm !== 'off';
  if (replaced) delete raw.sound;
  return filterCue(raw, settings);
}
