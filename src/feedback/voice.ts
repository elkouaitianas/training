export interface Voice {
  speak(text: string): void;
  cancel(): void;
  /**
   * Vero se c'è una voce italiana, o se l'elenco delle voci è vuoto e una frase è partita
   * davvero; in entrambi i casi senza un errore dopo.
   */
  available?(): boolean;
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

  function noVoiceList(): boolean {
    try {
      return !synth?.getVoices().length;
    } catch {
      return true;
    }
  }

  // Le voci possono arrivare dopo: riprova a ogni `voiceschanged`.
  let cached = synth ? italianVoice() : undefined;
  /** Una frase è partita. Vale solo con l'elenco delle voci vuoto, come può restare su Android. */
  let started = false;
  /** L'ultima frase è fallita. */
  let broken = false;
  synth?.addEventListener?.('voiceschanged', () => {
    cached = italianVoice();
    if (cached) broken = false;
  });

  return {
    available() {
      cached ??= italianVoice();
      return !!synth && !!Utterance && !broken && (!!cached || (started && noVoiceList()));
    },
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
        u.onstart = () => {
          started = true;
          broken = false;
        };
        u.onerror = ({ error }) => {
          // Una frase sostituita o annullata non è un guasto.
          if (error !== 'interrupted' && error !== 'canceled') broken = true;
        };
        synth.speak(u);
      } catch {
        broken = true;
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
