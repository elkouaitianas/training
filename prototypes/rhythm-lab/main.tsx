/*
 * Prototipo usa e getta: quattro modi di sentire il ritmo senza guardare lo schermo.
 * Usa figura ed esercizi veri dell'app. Build: vedi prototypes/README.md.
 */
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BodyFigure, cycleSeconds, poseAt, skeleton } from '../../src/animation';
import { flessioni } from '../../src/content/exercises/flessioni';
import { squat } from '../../src/content/exercises/squat';
import { ponteGlutei } from '../../src/content/exercises/ponte-glutei';
import type { Exercise } from '../../src/domain/model/types';

const EXERCISES = [flessioni, squat, ponteGlutei];
const REPS = 8;
const LEAD = 1.2;
const MODES = [
  ['onda', 'Onda', 'Una nota segue il corpo: scende quando scendi, sale quando sali. A ogni ripetizione parte un po’ più acuta, così senti che la fine si avvicina.'],
  ['respiro', 'Respiro', 'Un soffio ti dice quando inspirare e quando espirare, al ritmo del movimento.'],
  ['conta', 'Conta', 'La voce dice quante ripetizioni restano: otto, sette, sei…'],
  ['battito', 'Battito', 'Due colpi per ripetizione: uno grave quando sei arrivato in fondo, uno acuto quando sei tornato su.'],
] as const;
type Mode = (typeof MODES)[number][0];
const WORDS = ['', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto'];
const STEPS = 64;

/** Distanza 0…1 dalla posa di partenza, lungo una ripetizione. */
function depthOf(e: Exercise): number[] {
  const at = (u: number) => Object.values(skeleton(poseAt(e.animation, u).pose)).flat() as number[];
  const zero = at(0);
  const raw = Array.from({ length: STEPS + 1 }, (_, i) =>
    Math.hypot(...at(i / STEPS / e.animation.repsPerCycle).map((v, k) => v - zero[k]!)),
  );
  const top = Math.max(...raw);
  return raw.map((v) => v / top);
}

function say(text: string) {
  const s = globalThis.speechSynthesis;
  if (!s) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'it-IT';
  u.rate = 1.15;
  const v = s.getVoices().find((x) => x.lang.toLowerCase().startsWith('it'));
  if (v) u.voice = v;
  s.cancel();
  s.speak(u);
}

function tone(ctx: AudioContext, out: AudioNode, f: number, t: number, dur: number, vol: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Tutti i suoni della serie, programmati in anticipo sull'orologio audio. */
function schedule(ctx: AudioContext, out: AudioNode, e: Exercise, mode: Mode, start: number) {
  const depth = depthOf(e);
  const T = e.secondsPerRep;
  const speed = depth.map((_, i) => Math.abs((depth[i + 1] ?? depth[i]!) - (depth[i - 1] ?? depth[i]!)) );
  const fast = Math.max(...speed);
  const far = depth.findIndex((d) => d > 0.985);
  // Il ponte parte da terra: lì allontanarsi dalla partenza vuol dire salire (ed espirare).
  const fromGround = e.id === 'ponte-glutei';
  for (let r = 0; r < REPS; r++) {
    const t = start + r * T;
    if (mode === 'onda') {
      const base = 392 * 2 ** (r / 12);
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      const f = Float32Array.from(depth, (d) => base * 2 ** (-(fromGround ? 1 - d : d) * (9 / 12)));
      o.frequency.setValueCurveAtTime(f, t, T - 0.01);
      o2.frequency.setValueCurveAtTime(f.map((x) => x * 2), t, T - 0.01);
      const v = Float32Array.from(speed, (s) => 0.34 * Math.min(1, (s / fast) * 1.4));
      v[0] = v[STEPS] = 0;
      g.gain.setValueCurveAtTime(v, t, T - 0.01);
      const soft = ctx.createGain();
      soft.gain.value = 0.25;
      o.connect(g);
      o2.connect(soft).connect(g);
      g.connect(out);
      for (const x of [o, o2]) { x.start(t); x.stop(t + T); }
    }
    if (mode === 'respiro') {
      const n = ctx.createBufferSource();
      const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * T), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      n.buffer = buf;
      const b = ctx.createBiquadFilter();
      b.type = 'bandpass';
      b.Q.value = 1.6;
      const c = Float32Array.from(depth, (d, i) => {
        const inhale = i < far !== fromGround;
        return inhale ? 1500 + 900 * d : 520 + 380 * d;
      });
      b.frequency.setValueCurveAtTime(c, t, T - 0.01);
      const g = ctx.createGain();
      const v = Float32Array.from(speed, (s) => 0.9 * Math.min(1, (s / fast) * 1.3));
      v[0] = v[STEPS] = 0;
      g.gain.setValueCurveAtTime(v, t, T - 0.01);
      n.connect(b).connect(g).connect(out);
      n.start(t);
      n.stop(t + T);
    }
    if (mode === 'battito') {
      tone(ctx, out, fromGround ? 660 : 330, t + (far / STEPS) * T, 0.16, 0.6);
      tone(ctx, out, fromGround ? 330 : 660, t + 0.93 * T, 0.12, 0.45);
    }
  }
  tone(ctx, out, 1320, start - 0.05, 0.35, 0.3);
  const end = start + REPS * T;
  tone(ctx, out, 988, end, 0.12, 0.45);
  tone(ctx, out, 740, end + 0.15, 0.25, 0.45);
}

function App() {
  const [exercise, setExercise] = useState<Exercise>(flessioni);
  const [mode, setMode] = useState<Mode>('onda');
  const [last, setLast] = useState(true);
  const [dark, setDark] = useState(false);
  const [time, setTime] = useState<number | null>(null);
  const audio = useRef<{ ctx: AudioContext; out: GainNode; start: number } | null>(null);
  const spoken = useRef(0);
  const total = REPS * exercise.secondsPerRep;

  const stop = () => {
    const a = audio.current;
    audio.current = null;
    if (a) {
      a.out.gain.setTargetAtTime(0, a.ctx.currentTime, 0.02);
      setTimeout(() => void a.ctx.close(), 150);
    }
    globalThis.speechSynthesis?.cancel();
    setTime(null);
    setDark(false);
  };
  const play = (e: Exercise, m: Mode) => {
    stop();
    const ctx = new AudioContext();
    void ctx.resume();
    const out = ctx.createGain();
    out.connect(ctx.destination);
    const start = ctx.currentTime + LEAD;
    schedule(ctx, out, e, m, start);
    audio.current = { ctx, out, start };
    spoken.current = REPS + 1;
    setTime(-LEAD);
  };

  useEffect(() => {
    if (time === null) return;
    const id = requestAnimationFrame(() => {
      const a = audio.current;
      if (!a) return;
      const t = a.ctx.currentTime - a.start;
      if (t > total + 0.6) return stop();
      const left = Math.min(REPS, Math.ceil((total - t) / exercise.secondsPerRep - 1e-6));
      if (t >= -0.05 && left > 0 && left < spoken.current) {
        spoken.current = left;
        if (mode === 'conta' || (last && left <= 3)) say(left === 1 && last ? 'ultima' : WORDS[left]!);
      }
      setTime(t);
    });
    return () => cancelAnimationFrame(id);
  });

  const t = Math.max(0, Math.min(total, time ?? 0));
  const left = Math.max(1, Math.ceil((total - t) / exercise.secondsPerRep - 1e-6));
  const phase = t / cycleSeconds(exercise.secondsPerRep, exercise.animation);
  const running = time !== null;
  const face = (
    <>
      <b className="n">{left}</b>
      <span className="name">{exercise.name}</span>
      <div className="fig"><BodyFigure clip={exercise.animation} phase={phase} /></div>
    </>
  );
  return (
    <main>
      <section className="phone">
        <div className="face">{face}</div>
        <div className="face full" aria-hidden style={{ clipPath: `inset(${(t / total) * 100}% 0 0 0)` }}>{face}</div>
        {dark && <button className="eyes" onClick={() => setDark(false)}>Occhi chiusi. Segui solo il suono.<small>Tocca per tornare a vedere</small></button>}
      </section>
      <section className="side">
        <h1>Sentire il ritmo</h1>
        <p>Appoggia il telefono a terra, alza il volume e prova a fare le {REPS} ripetizioni senza guardare.</p>
        <div className="modes" role="group" aria-label="Modo">
          {MODES.map(([id, name, text]) => (
            <button key={id} aria-pressed={mode === id} onClick={() => { setMode(id); play(exercise, id); }}>
              <b>{name}</b><span>{text}</span>
            </button>
          ))}
        </div>
        <div className="row" role="group" aria-label="Esercizio">
          {EXERCISES.map((e) => (
            <button key={e.id} aria-pressed={e === exercise} onClick={() => { stop(); setExercise(e); }}>{e.name}</button>
          ))}
        </div>
        <label><input id="last" type="checkbox" checked={last} onChange={(ev) => setLast(ev.target.checked)} /> La voce dice le ultime tre: “tre, due, ultima”</label>
        <div className="row">
          <button className="go" onClick={() => (running ? stop() : play(exercise, mode))}>{running ? 'Ferma' : 'Ascolta'}</button>
          <button onClick={() => { if (!running) play(exercise, mode); setDark(true); }}>Prova a occhi chiusi</button>
        </div>
        {!('speechSynthesis' in globalThis) && <p className="warn">Qui la voce non è disponibile. Apri la pagina in Chrome per sentirla.</p>}
      </section>
    </main>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
