import type { Catalog } from '../domain/model';
import type { EngineEvent } from '../domain/engine/types';
import { cueFor, type FeedbackSettings } from './cues';
import { createHaptics, type Haptics } from './haptics';
import { createSoundPlayer, type SoundPlayer } from './sounds';
import { createVoice, type Voice } from './voice';

export interface Feedback {
  unlock(): Promise<void>;
  handle(events: readonly EngineEvent[]): void;
  stop(): void;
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
  return {
    unlock: () => sound.unlock(),
    handle(events) {
      for (const event of events) {
        // Impostazioni lette a ogni evento: effetto immediato (REQ-AUD-04).
        const cue = cueFor(event, opts.catalog, opts.getSettings());
        if (!cue) continue;
        if (cue.sound) sound.play(cue.sound);
        if (cue.speak) voice.speak(cue.speak);
        if (cue.vibrate) haptics.vibrate(cue.vibrate);
      }
    },
    stop() {
      voice.cancel();
    },
  };
}
