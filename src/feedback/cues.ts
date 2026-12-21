import type { Catalog } from '../domain/model';
import type { EngineEvent } from '../domain/engine/types';

export type SoundId = 'tick' | 'go' | 'end' | 'rest' | 'finish';
export type VibrationId = 'short' | 'medium' | 'long';
export interface Cue {
  sound?: SoundId;
  speak?: string;
  vibrate?: VibrationId;
}
export interface FeedbackSettings {
  sound: boolean;
  voice: boolean;
  vibration: boolean;
}

/** Tutto attivo di default (REQ-AUD-04). */
export const DEFAULT_FEEDBACK_SETTINGS: FeedbackSettings = {
  sound: true,
  voice: true,
  vibration: true,
};

export const VIBRATION_MS: Record<VibrationId, number> = {
  short: 40,
  medium: 100,
  long: 200,
};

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
): Cue | null {
  const raw = rawCue(event, catalog);
  if (!raw) return null;
  const cue: Cue = {};
  if (settings.sound && raw.sound) cue.sound = raw.sound;
  if (settings.voice && raw.speak) cue.speak = raw.speak;
  if (settings.vibration && raw.vibrate) cue.vibrate = raw.vibrate;
  return cue.sound || cue.speak || cue.vibrate ? cue : null;
}
