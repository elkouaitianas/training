import type { Catalog } from '../domain/model';
import type { EngineEvent } from '../domain/engine/types';
import { cueFor, filterCue, type Cue, type CueContext, type FeedbackSettings } from './cues';
import { createHaptics, type Haptics } from './haptics';
import { createRhythmPlayer, isRepSet, type RhythmState } from './rhythm';
import { createSoundPlayer, type SoundPlayer } from './sounds';
import { createVoice, type Voice } from './voice';

export interface Feedback {
  unlock(): Promise<void>;
  handle(events: readonly EngineEvent[], context?: CueContext): void;
  /** Un segnale che non nasce da un evento del motore (Coach), con le stesse impostazioni. */
  cue?(cue: Cue, done?: () => void): void;
  stop(): void;
  /** Da chiamare a ogni nuovo snapshot: il conto a voce segue il tempo della figura. */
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
  const rhythm = createRhythmPlayer({ getSettings: opts.getSettings, voice });
  /** Il segmento in corso è una serie a ripetizioni. */
  let repSet = false;
  function play(cue: Cue, done?: () => void): void {
    if (cue.sound) sound.play(cue.sound);
    if (cue.speak) {
      // La frase nuova sostituisce la parola del conto: il conto non deve più zittirla.
      rhythm.release();
      if (done) voice.speak(cue.speak, done);
      else voice.speak(cue.speak);
    } else done?.();
    if (cue.vibrate) haptics.vibrate(cue.vibrate);
  }
  return {
    unlock: () => sound.unlock(),
    cue(raw, done) {
      const cue = filterCue(raw, opts.getSettings());
      if (cue) play(cue, done);
      else done?.();
    },
    handle(events, context) {
      for (const event of events) {
        if (event.type === 'SEGMENT_STARTED') repSet = isRepSet(event.segment);
        // Impostazioni lette a ogni evento: effetto immediato (REQ-AUD-04).
        const voiceCounts = repSet && (voice.available?.() ?? true);
        const cue = cueFor(event, opts.catalog, opts.getSettings(), voiceCounts, context);
        if (cue) play(cue);
      }
    },
    follow: rhythm.follow,
    stop() {
      voice.cancel();
    },
  };
}
