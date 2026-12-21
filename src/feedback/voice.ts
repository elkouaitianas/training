export interface Voice {
  speak(text: string): void;
  cancel(): void;
}

export function createVoice(
  deps: {
    speechSynthesis?: SpeechSynthesis;
    Utterance?: typeof SpeechSynthesisUtterance;
  } = {},
): Voice {
  const synth =
    deps.speechSynthesis ?? (typeof speechSynthesis !== 'undefined' ? speechSynthesis : undefined);
  const Utterance =
    deps.Utterance ??
    (typeof SpeechSynthesisUtterance !== 'undefined' ? SpeechSynthesisUtterance : undefined);

  function italianVoice(): SpeechSynthesisVoice | undefined {
    try {
      return synth?.getVoices().find((v) => v.lang.toLowerCase().startsWith('it'));
    } catch {
      return undefined;
    }
  }

  // Le voci possono arrivare dopo: riprova a ogni `voiceschanged`.
  let cached = synth ? italianVoice() : undefined;
  synth?.addEventListener?.('voiceschanged', () => {
    cached = italianVoice();
  });

  return {
    speak(text) {
      if (!synth || !Utterance) return;
      try {
        synth.cancel();
        const u = new Utterance(text);
        u.lang = 'it-IT';
        u.rate = 1;
        u.pitch = 1;
        const v = cached ?? italianVoice();
        if (v) u.voice = v;
        synth.speak(u);
      } catch {
        // Voce non disponibile: nessun errore.
      }
    },
    cancel() {
      try {
        synth?.cancel();
      } catch {
        // ignorato
      }
    },
  };
}
