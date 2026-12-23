import type { SoundId } from './cues';

export interface SoundPlayer {
  unlock(): Promise<void>;
  play(id: SoundId): void;
  /** L'unico `AudioContext` dell'app, per il ritmo; `null` se non disponibile. */
  context?(): AudioContext | null;
}

interface ToneSpec {
  f: number;
  /** Ritardo di partenza (s). */
  t?: number;
  dur: number;
  vol: number;
  attack?: number;
  release?: number;
}

/** Set A · Classico: stessi parametri di prototypes/sound-lab/index.html (REQ-AUD-05). */
export const CLASSIC_PACK: Record<SoundId, ToneSpec[]> = {
  tick: [{ f: 880, dur: 0.12, vol: 0.5 }],
  go: [{ f: 1320, dur: 0.5, vol: 0.5, release: 0.55 }],
  end: [
    { f: 988, dur: 0.12, vol: 0.45 },
    { f: 740, t: 0.15, dur: 0.25, vol: 0.45 },
  ],
  rest: [{ f: 523, dur: 0.6, vol: 0.4, attack: 0.03 }],
  finish: [523, 659, 784, 1047].map((f, i) => ({
    f,
    t: i * 0.14,
    dur: i === 3 ? 0.7 : 0.14,
    vol: 0.45,
  })),
};

function defaultCreateContext(): AudioContext {
  const w = globalThis as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) throw new Error('Web Audio non disponibile');
  return new Ctor();
}

export function createSoundPlayer(deps: { createContext?: () => AudioContext } = {}): SoundPlayer {
  const createContext = deps.createContext ?? defaultCreateContext;
  let ctx: AudioContext | null = null;
  let failed = false;

  function getContext(): AudioContext | null {
    if (ctx) return ctx;
    if (failed) return null;
    try {
      ctx = createContext();
    } catch {
      failed = true;
      return null;
    }
    return ctx;
  }

  function resumeIfSuspended(c: AudioContext): Promise<void> {
    if (c.state !== 'suspended') return Promise.resolve();
    try {
      return Promise.resolve(c.resume()).catch(() => undefined);
    } catch {
      return Promise.resolve();
    }
  }

  function tone(c: AudioContext, spec: ToneSpec): void {
    const { f, t = 0, dur, vol, attack = 0.005 } = spec;
    const release = spec.release ?? dur;
    const t0 = c.currentTime + t;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + release);
    o.connect(g);
    g.connect(c.destination);
    o.start(t0);
    o.stop(t0 + release + 0.05);
  }

  return {
    context: getContext,
    async unlock() {
      const c = getContext();
      if (c) await resumeIfSuspended(c);
    },
    play(id) {
      const c = getContext();
      if (!c) return;
      void resumeIfSuspended(c);
      try {
        for (const spec of CLASSIC_PACK[id]) tone(c, spec);
      } catch {
        // Audio non disponibile: nessun errore verso l'utente.
      }
    },
  };
}
