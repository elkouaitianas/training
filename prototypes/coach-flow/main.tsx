/* Bozza del Coach nell'app (D-090). Persona e fotocamera sono simulate. Usa e getta. */
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BodyFigure, breathAt, capsulePath, frameView, poseAt, skeleton } from '../../src/animation';
import { cycleSeconds } from '../../src/animation/pose';
import { squat } from '../../src/content/exercises/squat';
import { ponteGlutei } from '../../src/content/exercises/ponte-glutei';
import { Level } from '../../src/ui/components/Level';
import '../../src/ui/screens/Run/run.css';

type P = [number, number];
type Mode = 'sagoma' | 'video' | 'segnale';
type Side = 'left' | 'right' | null;
const W = 90;
const H = 160;
const NAMES = ['head', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR'] as const;
type Body = Record<(typeof NAMES)[number], P>;

const PLAN = [
  { ex: squat, reps: 8, front: true, say: 'Squat, otto volte. Mettiti davanti al telefono.', where: 'Di fronte al telefono' },
  { ex: ponteGlutei, reps: 6, front: false, say: 'Ponte glutei, sei volte. Sdraiati di lato al telefono.', where: 'Di lato al telefono' },
];
const REP = 2.7;
const WAIT_MAX = 20;
const REST = 14;
const WORDS = ['zero', 'una', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette'];

function say(text: string, on: boolean) {
  try {
    speechSynthesis.cancel();
    if (!on) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'it-IT';
    const v = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith('it'));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch {
    /* senza voce la bozza funziona lo stesso */
  }
}

/** Persona di fronte: `d` 0 in piedi, 1 in fondo allo squat. */
function frontBody(d: number, dx: number): Body {
  const x = 45 + dx;
  const hip = 88 + 27 * d;
  const sh = 52 + 31 * d;
  const kn = 118 + 4 * d;
  const pair = (off: number, y: number): [P, P] => [[x - off, y], [x + off, y]];
  const [shL, shR] = pair(10, sh);
  const [elL, elR] = pair(13 - 2 * d, sh + 16 - 6 * d);
  const [wrL, wrR] = pair(13 - 9 * d, sh + 31 - 22 * d);
  const [hipL, hipR] = pair(6.5, hip);
  const [knL, knR] = pair(8 + 7 * d, kn);
  const [anL, anR] = pair(9, 146);
  return { head: [x, sh - 15], shL, shR, elL, elR, wrL, wrR, hipL, hipR, knL, knR, anL, anR };
}

/** Persona di lato, dalla stessa posa della figura guida. */
function sideBody(u: number, dx: number): Body {
  const s = skeleton(poseAt(ponteGlutei.animation, u).pose);
  const v = frameView(ponteGlutei.animation);
  const k = 78 / v.width;
  const m = (p: readonly number[]): P => [45 + dx + (p[0]! - v.x - v.width / 2) * k, 128 - p[1]! * k];
  return {
    head: m(s.headC), shL: m(s.shoulder), shR: m(s.shoulder), elL: m(s.elbowN), elR: m(s.elbowF), wrL: m(s.wristN), wrR: m(s.wristF),
    hipL: m(s.hip), hipR: m(s.hip), knL: m(s.kneeN), knR: m(s.kneeF), anL: m(s.ankleN), anR: m(s.ankleF),
  };
}

const LIMBS: [keyof Body, keyof Body, number, number][] = [
  ['hipR', 'knR', 5, 3.8], ['knR', 'anR', 3.8, 2.8], ['shR', 'elR', 3.2, 2.7], ['elR', 'wrR', 2.7, 2.2],
  ['hipL', 'knL', 5, 3.8], ['knL', 'anL', 3.8, 2.8], ['shL', 'elL', 3.2, 2.7], ['elL', 'wrL', 2.7, 2.2],
];
const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

function Person({ b, front, skin, shirt, legs }: { b: Body; front: boolean; skin: string; shirt: string; legs: string }) {
  const k = front ? 1 : 0.78;
  return (
    <>
      {LIMBS.map(([p, q, r1, r2]) => (
        <path key={p + q} d={capsulePath(b[p], b[q], r1 * k, r2 * k)} fill={p.startsWith('hip') ? legs : p.startsWith('kn') ? legs : skin} />
      ))}
      <path d={capsulePath(mid(b.shL, b.shR), mid(b.hipL, b.hipR), front ? 11 : 5.4, front ? 8.6 : 5.2)} fill={shirt} />
      <circle cx={b.head[0]} cy={b.head[1]} r={7.6 * k} fill={skin} />
    </>
  );
}

function Camera({ b, front, style }: { b: Body; front: boolean; style: 'video' | 'sagoma' }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" width="100%" height="100%" aria-hidden="true">
      {style === 'video' ? (
        <>
          <rect width={W} height={H} fill="#cfc6b8" />
          <rect x="56" y="18" width="24" height="32" fill="#f3efe6" />
          <rect x="59" y="21" width="18" height="26" fill="#9cc3d6" />
          <rect y="112" width={W} height="48" fill="#a57f5c" />
          <path d="M0 76h44q8 0 8 8v32H0z" fill="#6d7f74" />
          <path d="M0 98h56v18H0z" fill="#5a6b61" />
          <path d="M6 150L18 124H74L86 150z" fill="#4b5f8f" />
          <Person b={b} front={front} skin="#c98d68" shirt="#d5533c" legs="#27304a" />
        </>
      ) : (
        <>
          <rect width={W} height={H} fill="#0a1230" />
          <Person b={b} front={front} skin="#e8edff" shirt="#e8edff" legs="#e8edff" />
        </>
      )}
    </svg>
  );
}

interface Sim {
  step: number;
  phase: 'pos' | 'go' | 'set' | 'rest' | 'end';
  t: number;
  total: number;
  done: number;
  u: number;
  dx: number;
  want: number;
  seenFor: number;
  outFor: number;
  stillFor: number;
  stopped: boolean;
  timed: boolean;
  big: boolean;
  told: string;
  auto: boolean;
  paused: boolean;
}
const fresh = (step: number, auto: boolean): Sim => ({
  step, phase: 'pos', t: 0, total: 0, done: 0, u: 0, dx: 30, want: 0, seenFor: 0, outFor: 0, stillFor: 0,
  stopped: false, timed: false, big: true, told: '', auto, paused: false,
});

function App() {
  const [mode, setMode] = useState<Mode>('sagoma');
  const [voice, setVoice] = useState(true);
  const [full, setFull] = useState(false);
  const [started, setStarted] = useState(false);
  const [, tick] = useState(0);
  const sim = useRef(fresh(0, true));
  const jitter = useRef({ at: 0, b: null as Body | null });
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const speak = (key: string, text: string) => {
    if (sim.current.told === key) return;
    sim.current.told = key;
    say(text, voiceRef.current);
  };

  const bodyNow = (): Body => {
    const s = sim.current;
    const plan = PLAN[s.step]!;
    const u = s.phase === 'set' ? s.u : 0;
    return plan.front ? frontBody((1 - Math.cos(2 * Math.PI * u)) / 2, s.dx) : sideBody(u, s.dx);
  };
  const sideOut = (): Side => {
    const xs = Object.values(bodyNow()).map((p) => p[0]);
    if (Math.min(...xs) < 1) return 'left';
    return Math.max(...xs) > W - 1 ? 'right' : null;
  };

  useEffect(() => {
    if (!started) return;
    let last = performance.now();
    let id = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (sim.current.paused) {
        id = requestAnimationFrame(loop);
        return;
      }
      const s = sim.current;
      const plan = PLAN[s.step]!;
      if (s.phase !== 'end') {
        s.t += dt;
        s.total += dt;
      }
      // All'inizio la persona entra dopo qualche secondo.
      const target = s.phase === 'pos' && s.t < 6 ? 30 : s.want;
      const gap = target - s.dx;
      s.dx += Math.sign(gap) * Math.min(Math.abs(gap), 26 * dt);
      const out = sideOut();
      s.outFor = out ? s.outFor + dt : 0;
      s.seenFor = out ? 0 : s.seenFor + dt;

      if (s.phase === 'pos') {
        speak('place' + s.step, plan.say);
        if (s.seenFor > 1.2 && gap === 0) Object.assign(s, { phase: 'go', t: 0 });
        else if (s.t > WAIT_MAX) {
          speak('timed', 'Non ti vedo ancora. Andiamo a tempo.');
          Object.assign(s, { phase: 'set', t: 0, timed: true, big: false });
        }
      } else if (s.phase === 'go') {
        speak('go', 'Ti vedo. Tre, due, uno, via!');
        if (s.t > 3.6) Object.assign(s, { phase: 'set', t: 0, big: false });
      } else if (s.phase === 'set') {
        if (s.auto && !s.timed && s.step === 0 && s.done === 3 && s.u > 0.05 && s.want === 0) s.want = 34;
        if (s.auto && s.want === 34 && s.outFor > 4.5) Object.assign(s, { want: 0, auto: false });
        const moving = s.timed || (!out && !s.stopped && Math.abs(s.want - s.dx) < 0.5 && !s.big);
        if (moving) {
          s.stillFor = 0;
          s.u += dt / REP;
          if (s.u >= 1) {
            s.u = 0;
            s.done += 1;
            const left = plan.reps - s.done;
            if (left > 0) speak('n' + s.done, left === 1 ? 'Ultima' : WORDS[left]!);
          }
        } else {
          s.stillFor += dt;
          s.u = s.u > 0.5 ? Math.min(1 - 1e-6, s.u + dt / REP) : Math.max(0, s.u - dt / REP);
          if (s.u > 0.99) s.u = 0;
        }
        if (!s.timed) {
          if (s.outFor > 1.5 && !s.big) {
            s.big = true;
            const right = out === 'right';
            speak('out' + s.done, `Non ti vedo tutto. Spostati ${right ? 'a sinistra' : 'a destra'}.`);
          }
          if (s.big && s.seenFor > 1) {
            s.big = false;
            speak('back' + s.done, 'Ti vedo. Riprendi.');
          }
          const left = plan.reps - s.done;
          if (s.stopped && s.stillFor > 8) speak('still' + s.done, left === 1 ? 'Ne manca una.' : `Ne mancano ${WORDS[left] ?? left}.`);
        }
        const late = !s.timed && s.stillFor > 20;
        if (s.done >= plan.reps || late) {
          Object.assign(s, { phase: s.step + 1 < PLAN.length ? 'rest' : 'end', t: 0, big: false, stopped: false, want: 0 });
          if (s.phase === 'end') speak('end', 'Finito. Ottimo lavoro!');
          else speak('rest', `${late ? 'Chiudo qui la serie.' : 'Fatto.'} Riposo. Dopo, ponte glutei: sdraiati di lato al telefono.`);
        }
      } else if (s.phase === 'rest' && s.t > REST) {
        sim.current = { ...fresh(s.step + 1, false), total: s.total, told: 'x' };
      }
      // Come sul telefono: circa 17 letture al secondo, con un poco di tremolio.
      if (now - jitter.current.at > 58 || !jitter.current.b) {
        const raw = bodyNow();
        const n = () => (Math.random() - 0.5) * 1.1;
        const b = {} as Body;
        for (const k of NAMES) {
          const was = jitter.current.b?.[k] ?? raw[k];
          b[k] = [was[0] + (raw[k][0] + n() - was[0]) * 0.6, was[1] + (raw[k][1] + n() - was[1]) * 0.6];
        }
        jitter.current = { at: now, b };
      }
      tick((x) => x + 1);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [started]);

  const go = (step: number, auto = false) => {
    sim.current = fresh(step, auto);
    jitter.current.b = null;
    say('', false);
    setStarted(true);
  };

  const s = sim.current;
  const plan = PLAN[s.step]!;
  const { ex } = plan;
  const next = PLAN[s.step + 1];
  const out = started ? sideOut() : null;
  const left = plan.reps - s.done;
  const preview = s.phase === 'rest' && s.t > REST - 5;
  const mirror = started && (s.phase === 'pos' ? s.t > 3 : s.phase === 'go' || (s.phase === 'set' && s.big));
  const small = s.phase === 'set' && !s.big && !s.timed;

  let count: number | string = left || '✓';
  let name = ex.name;
  let sub = ' ';
  let level = left / plan.reps;
  if (s.phase === 'pos') [sub, level, count] = [plan.where, 0, plan.reps];
  if (s.phase === 'go') [count, sub] = [Math.max(1, 3 - Math.floor(Math.max(0, s.t - 0.6))), 'Ti vedo'];
  if (s.phase === 'set' && s.timed) sub = 'A tempo: non ti conto';
  if (s.phase === 'rest') {
    count = Math.max(1, Math.ceil(REST - s.t));
    level = s.t / REST;
    name = preview ? next!.ex.name : 'Riposo';
    sub = preview ? next!.where : `Dopo: ${next!.ex.name}, di lato`;
  }
  if (s.phase === 'end') [name, sub, level] = ['Finito', 'Ricomincia con i tasti qui sotto', 1];
  const clip = preview ? next!.ex.animation : ex.animation;
  const secs = preview ? next!.ex.secondsPerRep : ex.secondsPerRep;
  const figure = <BodyFigure clip={clip} phase={(s.t / cycleSeconds(secs, clip)) % 1} reducedMotion={reduced} title={ex.name} />;
  const breath = breathAt(s.t * 1000);
  const body = jitter.current.b ?? bodyNow();
  const edge = out && s.phase !== 'rest' && s.phase !== 'end' && !(s.phase === 'pos' && s.t <= 3) && !s.timed ? out : null;

  return (
    <div className={full ? 'lab full' : 'lab'}>
      <div className="phone">
        <div className="run">
          <Level value={level} tone={s.phase === 'rest' || s.phase === 'pos' ? 'rest' : 'work'}>
            <div className="run-screen">
              <div className="run-meta">
                <span>Giro 1 di 1</span>
                <span>{`${Math.floor(s.total / 60)}:${String(Math.floor(s.total % 60)).padStart(2, '0')}`}</span>
              </div>
              <div className="run-count">{count}</div>
              <div className="run-namebox">
                <div className="run-name">{name}</div>
                <div className="run-sub">{sub}</div>
              </div>
              <div className="run-stage">
                {s.phase === 'rest' && !preview ? (
                  <div className="run-breath">
                    <div className="run-orb" style={{ transform: `scale(${reduced ? 1 : 0.68 + 0.32 * breath.scale})` }}>
                      <span>{breath.word}</span>
                    </div>
                  </div>
                ) : (
                  <div className="run-figure">{figure}</div>
                )}
              </div>
              <div className="run-controls">
                <button type="button" className="run-button" aria-label={s.paused ? 'Riprendi' : 'Pausa'} onClick={() => { s.paused = !s.paused; say('', false); tick((x) => x + 1); }}>
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    {s.paused ? <path d="M7 4v16l13-8z" /> : <path d="M5.5 4H10v16H5.5zM14 4h4.5v16H14z" />}
                  </svg>
                </button>
                <button type="button" className="run-button" aria-label="Salta" onClick={() => go(next ? s.step + 1 : 0)}>
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 5v14l10-6v6h3V5h-3v6z" /></svg>
                </button>
              </div>
            </div>
          </Level>
          {mirror && (
            <div className="mirror">
              <Camera b={body} front={plan.front} style="video" />
              <div className="mirror-top">
                <b>{s.phase === 'pos' ? ex.name : count}</b>
                <span>{out ? `Spostati ${out === 'right' ? 'a sinistra' : 'a destra'}` : s.phase === 'pos' ? 'Resta fermo' : 'Ti vedo'}</span>
              </div>
              <div className="mini guide l-full">{figure}</div>
            </div>
          )}
          {small && mode !== 'segnale' && (
            <div className={edge ? `mini mini-${edge}` : 'mini'}>
              <Camera b={body} front={plan.front} style={mode} />
            </div>
          )}
          {small && mode === 'segnale' && <div className={edge ? 'dot dot-off' : 'dot'}>{edge ? 'Non ti vedo' : 'Ti vedo'}</div>}
          {edge && <div className={`edge edge-${edge}`} />}
          {!started && (
            <div className="cover l-full">
              <h1>Il Coach nell’app</h1>
              <p>Fotocamera e persona sono finte. Guarda uno squat di fronte e un ponte di lato.</p>
              <button type="button" className="go" onClick={() => go(0, true)}>Inizia</button>
            </div>
          )}
          {full && <button type="button" className="exit" onClick={() => setFull(false)}>Comandi</button>}
        </div>
      </div>
      <div className="desk">
        <div className="seg" role="group" aria-label="Durante la serie vedi">
          {([['sagoma', 'Sagoma'], ['video', 'Video'], ['segnale', 'Solo segnale']] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>{label}</button>
          ))}
        </div>
        <div className="row">
          <button type="button" onClick={() => go(0, true)}>Squat</button>
          <button type="button" onClick={() => go(1)}>Ponte</button>
          <button type="button" disabled={!started} aria-pressed={s.want !== 0} onClick={() => { s.want = s.want ? 0 : 34; s.auto = false; }}>{s.want ? 'Rientra' : 'Esci di lato'}</button>
          <button type="button" disabled={!started || s.phase !== 'set'} aria-pressed={s.stopped} onClick={() => { s.stopped = !s.stopped; }}>{s.stopped ? 'Riprendi' : 'Fermati'}</button>
          <button type="button" aria-pressed={voice} onClick={() => { setVoice(!voice); if (voice) say('', false); }}>Voce</button>
          <button type="button" onClick={() => setFull(true)}>Ingrandisci</button>
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
