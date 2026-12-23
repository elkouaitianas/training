import type { Catalog } from '../domain/model';
import type { EngineEvent } from '../domain/engine/types';
import { cueFor, type FeedbackSettings } from './cues';
import { createHaptics, type Haptics } from './haptics';
import { createRhythmPlayer, isRepSet, type RhythmState } from './rhythm';
import { createSoundPlayer, type SoundPlayer } from './sounds';
import { createVoice, type Voice } from './voice';

export interface Feedback {
  unlock(): Promise<void>;
  handle(events: readonly EngineEvent[]): void;
  stop(): void;
  /** Da chiamare a ogni nuovo snapshot: suono e voce seguono il tempo della figura. */
  follow?(state: RhythmState): void;
}

export function createFeedback(opts: {
  catalog: Catalog;
  getSettings: () => FeedbackSettings;
  sound?: SoundPlayer;
  voice?: Voice;
  haptics?: Haptics;
}): Feedback {
  const sound = opts.sound ?? createSoundPlayer();
  const voice = opts.voice ?? createVoice();
  const haptics = opts.haptics ?? createHaptics();
  const rhythm = createRhythmPlayer({ ...opts, sound, voice });
  /** Il segmento in corso è una serie a ripetizioni. */
  let repSet = false;
  return {
    unlock: () => sound.unlock(),
    handle(events) {
      for (const event of events) {
        if (event.type === 'SEGMENT_STARTED') repSet = isRepSet(event.segment);
        // Impostazioni lette a ogni evento: effetto immediato (REQ-AUD-04).
        const voiceCounts = repSet && (voice.available?.() ?? true);
        const cue = cueFor(event, opts.catalog, opts.getSettings(), voiceCounts);
        if (!cue) continue;
        if (cue.sound) sound.play(cue.sound);
        if (cue.speak) {
          // La frase nuova sostituisce la parola del ritmo: il ritmo non deve più zittirla.
          rhythm.release();
          voice.speak(cue.speak);
        }
        if (cue.vibrate) haptics.vibrate(cue.vibrate);
      }
    },
    follow: rhythm.follow,
    stop() {
      rhythm.stop();
      voice.cancel();
    },
  };
}
