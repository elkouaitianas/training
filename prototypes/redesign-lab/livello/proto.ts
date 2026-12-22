// Prototipo "Il livello" (D-068). Usa contenuti, suggerimento, compilatore e motore reali dell'app.
import { CATALOG } from '../../../src/content';
import { breathAt } from '../../../src/animation/breath';
import { compile, plannedDurationMs } from '../../../src/domain/compiler';
import * as engine from '../../../src/domain/engine';
import { suggest } from '../../../src/domain/suggest';
import type { Category, Exercise, Workout } from '../../../src/domain/model/types';
import { figure, viewBoxOf } from './figura';

const app = document.getElementById('app')!;
const ex = (id: string): Exercise => CATALOG.exercises[id]!;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FOR: [Category | '', string, string][] = [
  ['', 'allenarmi', 'Tutti'],
  ['full-body', 'tutto il corpo', 'Full Body'],
  ['parte-alta', 'la parte alta', 'Parte alta'],
  ['parte-bassa', 'la parte bassa', 'Parte bassa'],
  ['core', 'il core', 'Core'],
  ['cardio', 'il cardio', 'Cardio'],
  ['mobilita', 'la mobilità', 'Mobilità'],
];
const MIN = 10;
const MAX = 30;

type Screen = 'home' | 'list' | 'run' | 'pause' | 'end';
const st = {
  screen: 'home' as Screen,
  minutes: 20,
  cat: '' as Category | '',
  picked: null as Workout | null,
  sheet: '' as '' | 'cat' | 'look' | 'stop',
  color: 'blu',
  theme: '',
  hot: true,
};
try {
  Object.assign(st, JSON.parse(localStorage.getItem('livello') ?? '{}'));
} catch {
  /* memoria non disponibile: valgono i valori iniziali */
}
let run: engine.EngineState | null = null;
let level = 0;
let dragging = false;
let bornAt = performance.now();
let shown = '';

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
const proposal = () =>
  suggest(
    st.minutes,
    st.picked ? [st.picked] : CATALOG.workouts,
    CATALOG.exercises,
    st.picked ? undefined : st.cat || undefined,
  )!;
const levelOf = (minutes: number) => 42 + ((minutes - MIN) / (MAX - MIN)) * 47;

const I = {
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="4" width="4.5" height="16" rx="1.2"/><rect x="14" y="4" width="4.5" height="16" rx="1.2"/></svg>',
  skip: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 5v14l10-6v6h3V5h-3v6z"/></svg>',
  look: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3a9 9 0 1 0 0 18z" fill="currentColor"/><circle cx="12" cy="12" r="9"/></svg>',
};
const fig = (e: Exercise) => `<svg class="fig" data-fig viewBox="${viewBoxOf(e)}" aria-hidden="true"></svg>`;
const btn = (act: string, label: string, cls = '', v = '') =>
  `<button class="${cls}" data-act="${act}" data-v="${v}">${label}</button>`;

function home(): string {
  const p = proposal();
  const word = FOR.find((f) => f[0] === st.cat)![1];
  return `<div class="home"><div class="bar"><button class="ic" data-act="look" aria-label="Cambia aspetto">${I.look}</button></div>
  <div class="l"><p class="say">Ho</p><div class="n" data-min>${st.minutes}</div>
  <p class="say">minuti per ${btn('cat', word, 'word')}</p>
  <div class="pm">${btn('less', '−', 'ic round')}${btn('more', '+', 'ic round')}<span>o trascina il colore</span></div></div>
  <div class="r"><div class="stage">${fig(ex(p.workout.blocks[0]!.steps[0]!.exerciseId))}</div>
  <h2>${p.workout.name}</h2><p>${clock(p.plannedMs)}, livello ${p.workout.level}</p>
  ${btn('start', 'Inizia', 'go')}${btn('list', 'Mostra tutti gli allenamenti', 'link')}</div></div>`;
}

function runView(): string {
  const seg = engine.currentSegment(run!)!;
  const e = ex(seg.exerciseId!);
  const rest = seg.kind === 'rest';
  const reps = seg.target && 'reps' in seg.target ? seg.target.reps : null;
  const goal = reps ? `${reps} volte` : `${(seg.target as { seconds: number }).seconds} secondi`;
  const name = seg.kind === 'countdown' ? 'Preparati' : rest ? 'Riposo' : e.name;
  const sub =
    seg.kind === 'exercise' ? '' : seg.kind === 'transition' ? 'Preparati' : `Poi: ${e.name}, ${goal}`;
  return `<div class="run" data-act="${seg.kind === 'exercise' && reps ? 'reps' : ''}">
  <div class="top"><span>Giro ${seg.round} di ${seg.roundsTotal}</span><span data-clock></span></div>
  <div class="n" data-num></div><div class="tx"><h1 class="${name.length > 14 ? 'long' : ''}">${name}</h1><p>${sub}</p></div>
  <div class="stage">${rest ? '<div class="orb" data-orb><span></span></div>' : fig(e)}</div>
  <div class="ctl"><button class="ic round" data-act="pause" aria-label="Pausa">${I.pause}</button><button class="ic round" data-act="skip" aria-label="Salta">${I.skip}</button></div></div>`;
}

function pauseView(): string {
  const seg = engine.currentSegment(run!)!;
  return `<div class="flat"><h1>Pausa</h1><p>${seg.kind === 'rest' ? 'Riposo' : ex(seg.exerciseId!).name}, giro ${seg.round} di ${seg.roundsTotal}</p><p>${clock(engine.workoutElapsedMs(run!, performance.now()))} di allenamento</p><div class="grow"></div>
  ${btn('resume', 'Riprendi', 'go')}${btn('again', 'Ricomincia esercizio', 'link')}${btn('skip', 'Salta esercizio', 'link')}${btn('stop', 'Termina allenamento', 'link')}</div>`;
}

function endView(): string {
  const done = run!.timeline.filter(
    (s, i) => s.kind === 'exercise' && !run!.skipped.includes(i) && (i < run!.index || !run!.endedEarly),
  ).length;
  return `<div class="flat"><h1>${run!.endedEarly ? 'Terminato' : 'Finito'}</h1><div class="n small">${clock(run!.activeMsBeforeSegment)}</div><p>di allenamento, ${done} esercizi completati</p><div class="grow"></div>${btn('home', 'Chiudi', 'go')}</div>`;
}

function listView(): string {
  const rows = CATALOG.workouts.filter((w) => !st.cat || w.categories.includes(st.cat));
  return `<div class="list"><div class="bar"><h1>Tutti gli allenamenti</h1>${btn('home', 'Chiudi', 'link')}</div>
  <div class="chips">${FOR.map((f) => `<button class="chip" data-act="filter" data-v="${f[0]}" aria-pressed="${st.cat === f[0]}">${f[2]}</button>`).join('')}</div>
  <ul>${rows
    .map((w) => {
      const e = ex(w.blocks[0]!.steps[0]!.exerciseId);
      const t = plannedDurationMs(compile(w, CATALOG.exercises));
      return `<li><button data-act="pick" data-v="${w.id}"><svg class="mini" viewBox="${viewBoxOf(e)}" aria-hidden="true">${figure(e, e.secondsPerRep * 480, false)}</svg><span><b>${w.name}</b>${Math.round(t / 60000)} minuti, ${w.level}</span></button></li>`;
    })
    .join('')}</ul></div>`;
}

function sheet(): string {
  const opt = (act: string, v: string, label: string, on: boolean) =>
    `<button class="chip" data-act="${act}" data-v="${v}" aria-pressed="${on}">${label}</button>`;
  let body = '';
  if (st.sheet === 'cat')
    body = `<h2>Per cosa ti alleni?</h2><div class="opts">${FOR.map((f) => opt('setcat', f[0], f[0] ? f[2] : 'Qualsiasi', st.cat === f[0])).join('')}</div>`;
  if (st.sheet === 'look')
    body = `<h2>Prova l’aspetto</h2><p>Colore</p><div class="opts">${opt('color', 'blu', 'Blu', st.color === 'blu')}${opt('color', 'petrolio', 'Verde petrolio', st.color === 'petrolio')}</div><p>Sfondo</p><div class="opts">${opt('theme', '', 'Come il telefono', !st.theme)}${opt('theme', 'light', 'Chiaro', st.theme === 'light')}${opt('theme', 'dark', 'Scuro', st.theme === 'dark')}</div><p>Zona che lavora</p><div class="opts">${opt('hot', '1', 'Accesa', st.hot)}${opt('hot', '', 'Spenta', !st.hot)}</div>${btn('shut', 'Fatto', 'go')}`;
  if (st.sheet === 'stop')
    body = `<h2>Terminare l’allenamento?</h2>${btn('end', 'Termina', 'go')}${btn('shut', 'Continua', 'link')}`;
  return body && `<div class="veil" data-act="shut"><div class="sheet" role="dialog" aria-modal="true" data-act="">${body}</div></div>`;
}

/** Ricostruisce la schermata. I due strati sono uguali: quello pieno è ritagliato sul livello. */
function draw() {
  const seg = run && engine.currentSegment(run);
  const cool = st.screen === 'run' && seg && seg.kind !== 'exercise';
  app.className = `${st.color} ${cool ? 'cool' : ''}`;
  if (st.theme) app.dataset.mode = st.theme;
  else delete app.dataset.mode;
  const view = { home, list: listView, run: runView, pause: pauseView, end: endView }[st.screen]();
  const two = st.screen === 'home' || st.screen === 'run';
  app.innerHTML = two
    ? `<div class="ly up">${view}</div><div class="ly dn" aria-hidden="true">${view}</div>${sheet()}`
    : `<div class="ly ${st.screen === 'list' ? 'up' : 'dn'}" style="clip-path:none">${view}</div>${sheet()}`;
  app.querySelectorAll('.up+.dn button').forEach((b) => b.setAttribute('tabindex', '-1'));
  shown = key();
  frame();
}
const key = () => `${st.screen}/${run?.index}/${run?.status}`;
const each = (sel: string, fn: (el: HTMLElement) => void) =>
  app.querySelectorAll<HTMLElement>(sel).forEach(fn);

function frame() {
  const now = performance.now();
  if (st.screen === 'run' && run) {
    run = engine.tick(run, now).state;
    if (run.status === 'finished') st.screen = 'end';
    if (key() !== shown) return draw();
    const seg = engine.currentSegment(run)!;
    const left = engine.remainingMs(run, now);
    const gone = seg.durationMs - left;
    const reps = seg.target && 'reps' in seg.target ? seg.target.reps : null;
    if (seg.kind === 'exercise') level = (left / seg.durationMs) * 100;
    else {
      // Il riposo e la preparazione che lo segue riempiono insieme il colore.
      const prev = run.timeline[run.index - 1];
      const next = run.timeline[run.index + 1];
      const before = seg.kind === 'transition' && prev?.kind === 'rest' ? prev.durationMs : 0;
      const after = seg.kind === 'rest' && next?.kind === 'transition' ? next.durationMs : 0;
      level = ((before + gone) / (before + seg.durationMs + after)) * 100;
    }
    const num = String(seg.kind === 'exercise' && reps ? reps : Math.ceil(left / 1000));
    each('[data-num]', (el) => el.textContent !== num && (el.textContent = num));
    const c = clock(engine.workoutElapsedMs(run, now));
    each('[data-clock]', (el) => el.textContent !== c && (el.textContent = c));
    const e = ex(seg.exerciseId!);
    const f = figure(e, calm ? 0 : gone, st.hot);
    each('[data-fig]', (el) => (el.innerHTML = f));
    const b = breathAt(gone);
    each('[data-orb]', (el) => {
      el.style.transform = `scale(${calm ? 1 : 0.68 + 0.32 * b.scale})`;
      if (el.textContent !== b.word) el.firstElementChild!.textContent = b.word;
    });
  } else if (st.screen === 'home') {
    if (!dragging) {
      const to = levelOf(st.minutes);
      level = calm ? to : level + (to - level) * 0.16;
    }
    const e = ex(proposalCache().workout.blocks[0]!.steps[0]!.exerciseId);
    const f = figure(e, calm ? 0 : now - bornAt, st.hot);
    each('[data-fig]', (el) => (el.innerHTML = f));
  }
  app.style.setProperty('--level', `${level.toFixed(2)}%`);
}
let cache = { k: '', p: null as ReturnType<typeof proposal> | null };
function proposalCache() {
  const k = `${st.minutes}/${st.cat}/${st.picked?.id}`;
  if (cache.k !== k) cache = { k, p: proposal() };
  return cache.p!;
}
(function loop() {
  frame();
  requestAnimationFrame(loop);
})();

const save = () => {
  try {
    const { color, theme, hot, minutes } = st;
    localStorage.setItem('livello', JSON.stringify({ color, theme, hot, minutes }));
  } catch {
    /* senza memoria il prototipo funziona lo stesso */
  }
};
function setMinutes(m: number) {
  const v = Math.max(MIN, Math.min(MAX, Math.round(m / 5) * 5));
  if (v === st.minutes) return;
  st.minutes = v;
  save();
  draw();
}
let lock: { release(): Promise<void> } | null = null;
const wake = async (on: boolean) => {
  try {
    if (on) lock = await (navigator as any).wakeLock.request('screen');
    else await lock?.release();
  } catch {
    /* lo schermo può spegnersi: limite del prototipo */
  }
};

function act(a: string, v: string) {
  const now = performance.now();
  if (a === 'less') return setMinutes(st.minutes - 5);
  if (a === 'more') return setMinutes(st.minutes + 5);
  if (a === 'cat' || a === 'look' || a === 'stop') st.sheet = a;
  if (a === 'shut') st.sheet = '';
  if (a === 'setcat') { st.cat = v as Category; st.picked = null; st.sheet = ''; }
  if (a === 'filter') st.cat = v as Category;
  if (a === 'color') st.color = v;
  if (a === 'theme') st.theme = v;
  if (a === 'hot') st.hot = !!v;
  if (a === 'list') st.screen = 'list';
  if (a === 'pick') { st.picked = CATALOG.workouts.find((w) => w.id === v)!; st.cat = ''; st.screen = 'home'; }
  if (a === 'home') { st.screen = 'home'; run = null; }
  if (a === 'start') {
    run = engine.start(engine.createEngine(compile(proposal().workout, CATALOG.exercises)), now).state;
    st.screen = 'run';
    void wake(true);
  }
  if (run) {
    if (a === 'pause') { run = engine.pause(run, now).state; st.screen = 'pause'; }
    if (a === 'resume') { run = engine.resume(run, now).state; st.screen = 'run'; }
    if (a === 'reps') run = engine.completeReps(run, now).state;
    if (a === 'again') { run = engine.restartSegment(run, now).state; if (run.status === 'paused') run = engine.resume(run, now).state; st.screen = 'run'; }
    if (a === 'skip') { if (run.status === 'paused') run = engine.resume(run, now).state; run = engine.skip(run, now).state; st.screen = run.status === 'finished' ? 'end' : 'run'; }
    if (a === 'end') { run = engine.end(run, now).state; st.sheet = ''; st.screen = 'end'; }
    if (st.screen === 'end') void wake(false);
  }
  if (a === 'pick' || a === 'setcat') bornAt = now;
  save();
  draw();
}

// Trascinare in verticale sulla Home cambia il livello, quindi i minuti.
let from: { y: number; level: number; moved: boolean } | null = null;
app.addEventListener('pointerdown', (e) => {
  if (st.screen === 'home' && !st.sheet) from = { y: e.clientY, level: levelOf(st.minutes), moved: false };
});
addEventListener('pointermove', (e) => {
  if (!from) return;
  const dy = from.y - e.clientY;
  if (!from.moved && Math.abs(dy) < 8) return;
  from.moved = dragging = true;
  level = Math.max(30, Math.min(94, from.level + (dy / app.clientHeight) * 100));
  setMinutes(MIN + ((level - 42) / 47) * (MAX - MIN));
});
let swallow = false;
const drop = () => {
  swallow = !!from?.moved;
  from = null;
  dragging = false;
  setTimeout(() => (swallow = false), 60);
};
addEventListener('pointerup', drop);
addEventListener('pointercancel', drop);
app.addEventListener('click', (e) => {
  if (swallow) return;
  const el = (e.target as Element).closest<HTMLElement>('[data-act]');
  if (el?.dataset.act) act(el.dataset.act, el.dataset.v ?? '');
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && st.sheet) act('shut', '');
  if (st.screen !== 'home' || st.sheet) return;
  if (e.key === 'ArrowUp') setMinutes(st.minutes + 5);
  if (e.key === 'ArrowDown') setMinutes(st.minutes - 5);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && st.screen === 'run') act('pause', '');
  else if (!document.hidden && run && st.screen !== 'end') void wake(true);
});
draw();
