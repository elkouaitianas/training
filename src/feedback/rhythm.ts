/*
 * Ritmo delle ripetizioni (REQ-AUD-06, D-080). Suoni e voce seguono il tempo dello snapshot, lo
 * stesso di figura e numero. I suoni si programmano una ripetizione alla volta sull'orologio
 * audio. Timbri: prototypes/rhythm-lab.
 */
import { poseAt, skeleton } from '../animation/pose';
import type { Segment } from '../domain/compiler';
import type { AnimationClip, Catalog } from '../domain/model';
import type { FeedbackSettings, Rhythm } from './cues';
import type { SoundPlayer } from './sounds';
import type { Voice } from './voice';

export interface RhythmState {
  status: 'idle' | 'running' | 'paused' | 'finished';
  index: number;
  segment: Segment | null;
  /** Tempo trascorso nel segmento. */
  elapsedMs: number;
}

export const isRepSet = (segment: Segment): boolean =>
  segment.kind === 'exercise' && segment.target !== undefined && 'reps' in segment.target;

const STEPS = 64;
/** Sotto questa escursione il busto è fermo: conta tutta la figura. */
const STILL = 4;
/** Scarto tra audio e snapshot oltre il quale la ripetizione si riprogramma (s). */
const MAX_DRIFT = 0.06;
/** Dopo un avviso di spegnimento il suono sfuma in questo tempo (s). */
const FADE = 0.05;

/**
 * Altezza del corpo lungo la ripetizione `rep`: 0 = in basso, 1 = in alto. Viene dalle pose:
 * bacino, spalle e testa; se restano fermi, tutti i punti della figura.
 */
export function heightCurve(clip: AnimationClip, rep: number): number[] {
  const skeletons = Array.from({ length: STEPS + 1 }, (_, i) =>
    skeleton(poseAt(clip, ((rep % clip.repsPerCycle) + i / STEPS) / clip.repsPerCycle).pose),
  );
  let heights = skeletons.map((s) => s.hip[1] + s.shoulder[1] + s.headC[1]);
  if (Math.max(...heights) - Math.min(...heights) < STILL) {
    heights = skeletons.map((s) => Object.values(s).reduce((sum, p) => sum + p[1], 0));
  }
  const low = Math.min(...heights);
  const range = Math.max(...heights) - low || 1;
  return heights.map((h) => (h - low) / range);
}

/** Parola detta all'inizio di una ripetizione, con `left` ripetizioni da fare. */
export function repWord(rhythm: Rhythm, left: number, repMs: number): string | null {
  if (rhythm === 'off') return null;
  if (left > 3 && (rhythm !== 'count' || repMs < 1200)) return null;
  if (left === 1) return 'ultima';
  return ['due', 'tre'][left - 2] ?? String(left);
}

/** Nota di partenza di Onda: sale di un semitono, al massimo un'ottava in tutta la serie. */
export function waveBase(rep: number, reps: number): number {
  const step = reps > 1 ? Math.min(1, 12 / (reps - 1)) : 0;
  return 392 * 2 ** ((rep * step) / 12);
}

interface Rep {
  rhythm: Rhythm;
  levels: number[];
  seconds: number;
  /** Secondi della ripetizione già passati. */
  offset: number;
  base: number;
}

/** Programma il resto di una ripetizione. Restituisce la funzione che lo spegne. */
function playRep(ctx: AudioContext, rep: Rep): () => void {
  const { rhythm, levels, seconds, offset, base } = rep;
  const now = ctx.currentTime;
  const rest = seconds - offset;
  const out = ctx.createGain();
  out.connect(ctx.destination);
  const sources: AudioScheduledSourceNode[] = [];
  const run = (source: AudioScheduledSourceNode, from: number, to: number) => {
    sources.push(source);
    source.start(from);
    source.stop(to);
  };

  /** Valore della curva al passo (anche frazionario) `x`. */
  const at = (curve: number[], x: number) => {
    const i = Math.min(STEPS - 1, Math.max(0, Math.floor(x)));
    return curve[i]! + (curve[i + 1]! - curve[i]!) * (x - i);
  };
  /** La parte di `curve` che resta da suonare. */
  const tail = (curve: number[]) =>
    Float32Array.from(curve, (_, i) =>
      at(curve, ((offset + (rest * i) / STEPS) / seconds) * STEPS),
    );
  const slope = levels.map((_, i) => (levels[i + 1] ?? levels[i]!) - (levels[i - 1] ?? levels[i]!));
  const fastest = Math.max(...slope.map(Math.abs)) || 1;
  /** Volume che segue la velocità del movimento: nelle pause è silenzio, senza scatti. */
  const envelope = (peak: number, push: number) => {
    const curve = tail(slope.map((s) => peak * Math.min(1, (Math.abs(s) / fastest) * push)));
    curve[0] = curve[STEPS] = 0;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.setValueCurveAtTime(curve, now, rest - 0.01);
    gain.connect(out);
    return gain;
  };

  if (rhythm === 'wave') {
    const gain = envelope(0.34, 1.4);
    const soft = ctx.createGain();
    soft.gain.value = 0.25;
    soft.connect(gain);
    const notes = levels.map((level) => base * 2 ** (-(1 - level) * (9 / 12)));
    for (const [harmonic, target] of [
      [1, gain],
      [2, soft],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueCurveAtTime(tail(notes.map((f) => f * harmonic)), now, rest - 0.01);
      o.connect(target);
      run(o, now, now + rest);
    }
  } else if (rhythm === 'breath') {
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * rest), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.6;
    // Inspira mentre il corpo scende, espira mentre sale.
    let inhale = levels[0]! > 0.5;
    const pitch = levels.map((level, i) => {
      if (slope[i] !== 0) inhale = slope[i]! < 0;
      const travelled = Math.abs(level - levels[0]!);
      return inhale ? 1500 + 900 * travelled : 520 + 380 * travelled;
    });
    band.frequency.setValueCurveAtTime(tail(pitch), now, rest - 0.01);
    noise.connect(band);
    band.connect(envelope(0.5, 1.3));
    run(noise, now, now + rest);
  } else {
    // Battito: un colpo all'estremo opposto alla partenza, uno al ritorno.
    const far = levels[0]! > 0.5 ? 0 : 1;
    const first = levels.findIndex((level) => Math.abs(level - far) < 0.015);
    const back = levels.findIndex((level, i) => i > first && Math.abs(level - levels[0]!) < 0.05);
    const second = Math.min(0.93, back < 0 ? 0.93 : back / STEPS);
    for (const [when, high, length, volume] of [
      [first / STEPS, far === 1, 0.16, 0.5],
      [second, far === 0, 0.12, 0.45],
    ] as const) {
      const delay = when * seconds - offset;
      if (delay < 0) continue;
      const t = now + delay;
      const duration = Math.min(length, rest - delay);
      const o = ctx.createOscillator();
      const gain = ctx.createGain();
      o.frequency.setValueAtTime(high ? 660 : 330, t);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volume, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      o.connect(gain);
      gain.connect(out);
      run(o, t, t + duration + 0.02);
    }
  }

  return () => {
    const t = ctx.currentTime;
    out.gain.setValueAtTime(1, t);
    out.gain.linearRampToValueAtTime(0, t + FADE);
    for (const source of sources) source.stop(t + FADE);
  };
}

export interface RhythmPlayer {
  follow(state: RhythmState): void;
  /** Un altro segnale sta per parlare: la parola del ritmo non va più interrotta. */
  release(): void;
  /** Spegne suono e parola. */
  stop(): void;
}

export function createRhythmPlayer(opts: {
  catalog: Catalog;
  getSettings: () => FeedbackSettings;
  sound: SoundPlayer;
  voice: Voice;
}): RhythmPlayer {
  let playing: { rhythm: Rhythm; rep: number; start: number; stop: () => void } | null = null;
  let speaking = false;
  let waking = false;
  /** Ultimo segmento e tempo visti, e ripetizione per cui la voce ha già deciso. */
  let index = -1;
  let elapsed = 0;
  let spoken = -1;

  function silenceSound(): void {
    const old = playing;
    playing = null;
    try {
      old?.stop();
    } catch {
      // Audio non disponibile: il workout continua.
    }
  }

  function silenceVoice(): void {
    if (speaking) opts.voice.cancel();
    speaking = false;
  }

  function stop(): void {
    silenceSound();
    silenceVoice();
  }

  function sing(rhythm: Rhythm, rep: number, offset: number, make: () => Rep): void {
    try {
      const ctx = opts.sound.context?.();
      if (!ctx) return;
      if (ctx.state !== 'running') {
        silenceSound();
        // Una richiesta di ripresa alla volta, non una a ogni fotogramma.
        if (!waking) {
          waking = true;
          void ctx
            .resume()
            .catch(() => undefined)
            .finally(() => (waking = false));
        }
        return;
      }
      const start = ctx.currentTime - offset;
      if (
        playing?.rhythm === rhythm &&
        playing.rep === rep &&
        Math.abs(playing.start - start) <= MAX_DRIFT
      ) {
        return;
      }
      silenceSound();
      playing = { rhythm, rep, start, stop: playRep(ctx, make()) };
    } catch {
      // Audio non disponibile: il workout continua.
    }
  }

  return {
    stop,
    release() {
      speaking = false;
    },
    follow(state) {
      const { segment } = state;
      // Segmento nuovo o ripartito da capo: si ricomincia.
      if (state.index !== index || state.elapsedMs < elapsed) {
        silenceSound();
        spoken = -1;
      }
      index = state.index;
      elapsed = state.elapsedMs;

      const settings = opts.getSettings();
      const { rhythm } = settings;
      const exercise = segment?.exerciseId ? opts.catalog[segment.exerciseId] : undefined;
      if (
        state.status !== 'running' ||
        rhythm === 'off' ||
        !segment ||
        !isRepSet(segment) ||
        !exercise
      ) {
        stop();
        return;
      }
      const { reps } = segment.target as { reps: number };
      const repMs = segment.durationMs / reps;
      // Stesso conto del numero grande (T-920).
      const left = Math.max(1, Math.ceil(Math.round(segment.durationMs - elapsed) / repMs));
      const rep = reps - left;
      const seconds = repMs / 1000;
      const offset = Math.max(0, (elapsed - rep * repMs) / 1000);

      if (!settings.sound || rhythm === 'count' || seconds - offset < 0.05) silenceSound();
      else {
        sing(rhythm, rep, offset, () => ({
          rhythm,
          levels: heightCurve(exercise.animation, rep),
          seconds,
          offset,
          base: waveBase(rep, reps),
        }));
      }

      if (!settings.voice) silenceVoice();
      if (rep === spoken) return;
      spoken = rep;
      const word = repWord(rhythm, left, repMs);
      // Alla ripresa a metà ripetizione la parola è già passata.
      if (!settings.voice || !word || offset > Math.min(0.5, seconds / 2)) return;
      speaking = true;
      opts.voice.speak(word);
    },
  };
}
