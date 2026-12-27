/*
 * Conto delle ripetizioni a voce (REQ-AUD-06, D-081). Segue il tempo dello snapshot, lo stesso di
 * figura e numero.
 */
import type { Segment } from '../domain/compiler';
import type { FeedbackSettings, Rhythm } from './cues';
import type { Voice } from './voice';

export interface RhythmState {
  status: 'idle' | 'running' | 'paused' | 'finished';
  index: number;
  segment: Segment | null;
  /** Tempo trascorso nel segmento. */
  elapsedMs: number;
  /** Serie contata dal Coach: si dice ogni ripetizione, qualunque sia la scelta (REQ-COA-03). */
  counted?: boolean;
}

export const isRepSet = (segment: Segment): boolean =>
  segment.kind === 'exercise' && segment.target !== undefined && 'reps' in segment.target;

/** Parola detta all'inizio di una ripetizione, con `left` ripetizioni da fare. */
export function repWord(rhythm: Rhythm, left: number, repMs: number): string | null {
  if (rhythm === 'off') return null;
  if (left > 3 && (rhythm !== 'count' || repMs < 1200)) return null;
  if (left === 1) return 'ultima';
  return ['due', 'tre'][left - 2] ?? String(left);
}

export interface RhythmPlayer {
  follow(state: RhythmState): void;
  /** Un altro segnale sta per parlare: la parola del conto non va più interrotta. */
  release(): void;
}

export function createRhythmPlayer(opts: {
  getSettings: () => FeedbackSettings;
  voice: Voice;
}): RhythmPlayer {
  let speaking = false;
  /** Ultimo segmento e tempo visti, e ripetizione per cui la voce ha già deciso. */
  let index = -1;
  let elapsed = 0;
  let spoken = -1;

  function silence(): void {
    if (speaking) opts.voice.cancel();
    speaking = false;
  }

  return {
    release() {
      speaking = false;
    },
    follow(state) {
      const { segment, counted = false } = state;
      // Segmento nuovo o ripartito da capo: si ricomincia.
      if (state.index !== index || state.elapsedMs < elapsed) spoken = -1;
      index = state.index;
      elapsed = state.elapsedMs;

      const settings = opts.getSettings();
      const rhythm = counted ? 'count' : settings.rhythm;
      if (state.status !== 'running' || rhythm === 'off' || !segment || !isRepSet(segment)) {
        silence();
        return;
      }
      if (!settings.voice) silence();
      const { reps } = segment.target as { reps: number };
      const repMs = segment.durationMs / reps;
      // Stesso conto del numero grande (T-920).
      const left = Math.max(1, Math.ceil(Math.round(segment.durationMs - elapsed) / repMs));
      const rep = reps - left;
      if (rep === spoken) return;
      spoken = rep;
      // Contata: il totale si dice con la posizione, non al via.
      if (counted && rep === 0) return;
      // Contata: la cadenza la dà la persona, non c'è un minimo di durata.
      const word = repWord(rhythm, left, counted ? Infinity : repMs);
      // Alla ripresa a metà ripetizione la parola è già passata.
      if (!settings.voice || !word || elapsed - rep * repMs > Math.min(500, repMs / 2)) return;
      speaking = true;
      opts.voice.speak(word);
    },
  };
}
