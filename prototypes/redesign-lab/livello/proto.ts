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

type Screen = 'home' | 'list' | 'detail' | 'history' | 'settings' | 'run' | 'pause' | 'end';
type Lev = 'principiante' | 'intermedio' | 'avanzato';
const LEVELS: Lev[] = ['principiante', 'intermedio', 'avanzato'];
/** Scale di prova con i soli esercizi già animati (D-070 ne prevede di più). */
const SCALES = [
  ['flessioni-sulle-ginocchia', 'flessioni'],
  ['squat', 'squat-con-salto'],
  ['ponte-glutei', 'ponte-su-una-gamba'],
  ['crunch', 'bicicletta'],
  ['dead-bug', 'barchetta'],
  ['bruco', 'burpee'],
];
const st = {
  screen: 'home' as Screen,
  minutes: 20,
  cat: '' as Category | '',
  picked: null as Workout | null,
  draft: null as Workout | null,
  open: '',
  len: '',
  back: 'home' as Screen,
  sheet: '' as '' | 'cat' | 'level' | 'stop',
  theme: '',
  lev: 'principiante' as Lev,
  swaps: {} as Record<string, string>,
  off: [] as string[],
  done: [] as { name: string; ms: number; ok: boolean }[],
};
try {
  Object.assign(st, JSON.parse(localStorage.getItem('livello2') ?? '{}'));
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
const near = (id: string, step: number): string | undefined => {
  const scale = SCALES.find((x) => x.includes(id));
  return scale?.[scale.indexOf(id) + step];
};
/** Variante adatta al livello generale, salvo la scelta ricordata per quell'esercizio. */
function variant(id: string): string {
  const saved = st.swaps[id];
  if (saved) return saved;
  const scale = SCALES.find((x) => x.includes(id));
  if (!scale) return id;
  const max = LEVELS.indexOf(st.lev);
  const fit = scale.filter((x) => LEVELS.indexOf(ex(x).level) <= max);
  return fit[fit.length - 1] ?? scale[0]!;
}
/** Adatta gli esercizi al livello senza creare doppioni nello stesso blocco. */
const adapt = (w: Workout): Workout => ({
  ...w,
  blocks: w.blocks.map((b) => {
    const used = new Set(b.steps.map((x) => x.exerciseId));
    return {
      ...b,
      steps: b.steps.map((x) => {
        const to = variant(x.exerciseId);
        if (used.has(to)) return { ...x };
        used.add(to);
        return { ...x, exerciseId: to };
      }),
    };
  }),
});
const proposal = () =>
  suggest(
    st.minutes,
    (st.picked ? [st.picked] : CATALOG.workouts).map(adapt),
    CATALOG.exercises,
    st.picked ? undefined : st.cat || undefined,
  )!;
const levelOf = (minutes: number) => 42 + ((minutes - MIN) / (MAX - MIN)) * 47;

const I = {
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5.5" y="4" width="4.5" height="16" rx="1.2"/><rect x="14" y="4" width="4.5" height="16" rx="1.2"/></svg>',
  skip: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 5v14l10-6v6h3V5h-3v6z"/></svg>',
  hist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
  set: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="3"/><circle cx="9" cy="17" r="3"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
};
const fig = (e: Exercise) => `<svg class="fig" data-fig viewBox="${viewBoxOf(e)}" aria-hidden="true"></svg>`;
const btn = (act: string, label: string, cls = '', v = '') =>
  `<button class="${cls}" data-act="${act}" data-v="${v}">${label}</button>`;

function home(): string {
  const p = proposal();
  const word = FOR.find((f) => f[0] === st.cat)![1];
  return `<div class="home"><div class="bar"><button class="ic" data-act="history" aria-label="Storico">${I.hist}</button><button class="ic" data-act="settings" aria-label="Impostazioni">${I.set}</button></div>
  <div class="l"><p class="say">Ho</p><div class="n" data-min>${st.minutes}</div>
  <p class="say">minuti per ${btn('cat', word, 'word')}</p>
  <div class="pm">${btn('less', '−', 'ic round')}${btn('more', '+', 'ic round')}<span>o trascina il colore</span></div></div>
  <div class="r"><div class="stage">${fig(ex(p.workout.blocks[0]!.steps[0]!.exerciseId))}</div>
  <h2>${p.workout.name}</h2><p>${clock(p.plannedMs)}, livello ${btn('level', st.lev, 'word thin')}</p>
  ${btn('start', 'Inizia', 'go')}<div class="two">${btn('detail', 'Vedi esercizi', 'link')}${btn('list', 'Tutti gli allenamenti', 'link')}</div></div></div>`;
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
  const mins = (w: Workout) => plannedDurationMs(compile(adapt(w), CATALOG.exercises)) / 60000;
  const [lo, hi] = st.len ? st.len.split('-').map(Number) as [number, number] : [0, Infinity];
  const rows = CATALOG.workouts.filter(
    (w) => (!st.cat || w.categories.includes(st.cat)) && mins(w) >= lo && mins(w) <= hi,
  );
  return `<div class="list"><div class="bar"><h1>Tutti gli allenamenti</h1>${btn('home', 'Chiudi', 'link')}</div>
  <div class="chips">${FOR.map((f) => `<button class="chip" data-act="filter" data-v="${f[0]}" aria-pressed="${st.cat === f[0]}">${f[2]}</button>`).join('')}</div>
  <div class="chips">${[['', 'Ogni durata'], ['10-15', '10–15 min'], ['20-30', '20–30 min']].map(([v, l]) => `<button class="chip" data-act="len" data-v="${v}" aria-pressed="${st.len === v}">${l}</button>`).join('')}</div>
  ${rows.length ? '' : '<p>Nessun allenamento con questi filtri. Cambia durata o categoria.</p>'}<ul>${rows
    .map((w) => {
      const e = ex(w.blocks[0]!.steps[0]!.exerciseId);
      const t = plannedDurationMs(compile(adapt(w), CATALOG.exercises));
      return `<li><button data-act="pick" data-v="${w.id}"><svg class="mini" viewBox="${viewBoxOf(e)}" aria-hidden="true">${figure(e, e.secondsPerRep * 480, false)}</svg><span><b>${w.name}</b>${Math.round(t / 60000)} minuti</span></button></li>`;
    })
    .join('')}</ul></div>`;
}

const head = (title: string, act = 'home') =>
  `<div class="bar"><button class="ic" data-act="${act}" aria-label="Indietro">${I.back}</button><h1>${title}</h1></div>`;
const step = (label: string, v: string, value: string | number) =>
  `<div class="st"><span>${label}</span><button class="ic round" data-act="edit" data-v="${v}:-1" aria-label="${label}: meno">−</button><b>${value}</b><button class="ic round" data-act="edit" data-v="${v}:1" aria-label="${label}: più">+</button></div>`;

function detailView(): string {
  const w = st.draft!;
  const line = compile(w, CATALOG.exercises);
  const rows = w.blocks
    .map((b, bi) =>
      b.steps
        .map((x, i) => {
          const e = ex(x.exerciseId);
          const k = `${bi}-${i}`;
          const open = st.open === k;
          const qty = x.kind === 'reps' ? `${x.reps} volte` : `${x.seconds} s`;
          const free = (id?: string) => id && !b.steps.some((y) => y.exerciseId === id);
          const easy = near(e.id, -1);
          const hard = near(e.id, 1);
          return `<li><button data-act="open" data-v="${k}" aria-expanded="${open}"><svg class="mini" viewBox="${viewBoxOf(e)}" aria-hidden="true">${figure(e, e.secondsPerRep * 480, false)}</svg><span><b>${e.name}</b>${qty}, ${e.level}</span></button>${
            open
              ? `<div class="more"><svg class="big" data-prev="${e.id}" viewBox="${viewBoxOf(e)}" aria-hidden="true"></svg>${step(x.kind === 'reps' ? 'Volte' : 'Secondi', `q:${k}`, x.kind === 'reps' ? x.reps : x.seconds)}<div class="opts">${free(easy) ? btn('swap', 'Più facile', 'chip', `${k}:${easy}`) : ''}${free(hard) ? btn('swap', 'Più difficile', 'chip', `${k}:${hard}`) : ''}</div><h3>Come si fa</h3><ol>${e.instructions.map((t) => `<li>${t}</li>`).join('')}</ol><h3>Errori comuni</h3><ul>${e.commonErrors.map((t) => `<li>${t}</li>`).join('')}</ul></div>`
              : ''
          }</li>`;
        })
        .join(''),
    )
    .join('');
  return `<div class="page">${head(w.name, 'leave')}<div class="scroll"><p class="sum"><b>${clock(plannedDurationMs(line))}</b> livello ${btn('level', st.lev, 'word thin')}</p>
  ${w.blocks.map((b, bi) => `${w.blocks.length > 1 ? `<h3>Blocco ${bi + 1}</h3>` : ''}${step('Giri', `r:${bi}`, b.rounds)}${step('Riposo tra giri, secondi', `s:${bi}`, b.restBetweenRoundsSec)}`).join('')}
  <ul class="ex">${rows}</ul></div>${btn('start', 'Inizia', 'go')}</div>`;
}

function historyView(): string {
  const old = [
    ['Ieri', 'Core breve', '12:31', true],
    ['Sabato 19 dicembre', 'Gambe base', '13:20', true],
    ['Giovedì 17 dicembre', 'Cardio base', '06:48', false],
    ['Martedì 15 dicembre', 'Braccia e spalle base', '20:05', true],
  ] as const;
  const mine = st.done.map((d) => ['Oggi', d.name, clock(d.ms), d.ok] as const);
  return `<div class="page">${head('Storico')}<div class="scroll"><p>Le voci prima di oggi sono di esempio.</p><ul class="hi">${[...mine, ...old].map((x) => `<li><span><b>${x[1]}</b>${x[0]}${x[3] ? '' : ', interrotto'}</span><strong>${x[2]}</strong></li>`).join('')}</ul></div></div>`;
}

function settingsView(): string {
  const pick = (act: string, items: [string, string][], now: string) =>
    `<div class="opts">${items.map(([v, l]) => `<button class="chip" data-act="${act}" data-v="${v}" aria-pressed="${now === v}">${l}</button>`).join('')}</div>`;
  const sw = (v: string, l: string) =>
    `<button class="sw" role="switch" data-act="toggle" data-v="${v}" aria-checked="${!st.off.includes(v)}"><span>${l}</span><i></i></button>`;
  return `<div class="page">${head('Impostazioni')}<div class="scroll"><h3>Il tuo livello</h3>${pick('setlev', LEVELS.map((l) => [l, l[0]!.toUpperCase() + l.slice(1)]), st.lev)}<p>Ogni allenamento usa gli esercizi adatti. Puoi cambiarne uno alla volta prima di partire.</p>
  ${Object.keys(st.swaps).length ? btn('reset', 'Annulla i cambi dei singoli esercizi', 'link left') : ''}
  <h3>Tema</h3>${pick('theme', [['', 'Automatico'], ['light', 'Chiaro'], ['dark', 'Scuro']], st.theme)}<h3>Durante l’allenamento</h3>${sw('suoni', 'Suoni')}${sw('voce', 'Voce')}${sw('vibrazione', 'Vibrazione')}<p>Nel prototipo suoni, voce e vibrazione non sono attivi.</p></div></div>`;
}

function sheet(): string {
  const opt = (act: string, v: string, label: string, on: boolean) =>
    `<button class="chip" data-act="${act}" data-v="${v}" aria-pressed="${on}">${label}</button>`;
  let body = '';
  if (st.sheet === 'cat')
    body = `<h2>Per cosa ti alleni?</h2><div class="opts">${FOR.map((f) => opt('setcat', f[0], f[0] ? f[2] : 'Qualsiasi', st.cat === f[0])).join('')}</div>`;
  if (st.sheet === 'level')
    body = `<h2>Il tuo livello</h2><div class="opts">${LEVELS.map((l) => opt('setlev', l, l[0]!.toUpperCase() + l.slice(1), st.lev === l)).join('')}</div>`;
  if (st.sheet === 'stop')
    body = `<h2>Terminare l’allenamento?</h2>${btn('end', 'Termina', 'go')}${btn('shut', 'Continua', 'link')}`;
  return body && `<div class="veil" data-act="shut"><div class="sheet" role="dialog" aria-modal="true" data-act="">${body}</div></div>`;
}

/** Ricostruisce la schermata. I due strati sono uguali: quello pieno è ritagliato sul livello. */
function draw() {
  const seg = run && engine.currentSegment(run);
  const cool = st.screen === 'run' && seg && seg.kind !== 'exercise';
  app.className = cool ? 'cool' : '';
  if (st.theme) app.dataset.mode = st.theme;
  else delete app.dataset.mode;
  const view = { home, list: listView, detail: detailView, history: historyView, settings: settingsView, run: runView, pause: pauseView, end: endView }[st.screen]();
  const two = st.screen === 'home' || st.screen === 'run';
  const at = app.querySelector('.scroll')?.scrollTop ?? 0;
  const same = shown.split('/')[0] === st.screen;
  app.innerHTML = two
    ? `<div class="ly up">${view}</div><div class="ly dn" aria-hidden="true">${view}</div>${sheet()}`
    : `<div class="ly ${['pause', 'end'].includes(st.screen) ? 'dn' : 'up'}" style="clip-path:none">${view}</div>${sheet()}`;
  app.querySelectorAll('.up+.dn button').forEach((b) => b.setAttribute('tabindex', '-1'));
  if (same) app.querySelector('.scroll')?.scrollTo(0, at);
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
    if (run.status === 'finished') finish();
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
    const f = figure(e, calm ? 0 : gone, true);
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
    const f = figure(e, calm ? 0 : now - bornAt, true);
    each('[data-fig]', (el) => (el.innerHTML = f));
  }
  each('[data-prev]', (el) => (el.innerHTML = figure(ex(el.dataset.prev!), calm ? 0 : now - bornAt, true)));
  app.style.setProperty('--level', `${level.toFixed(2)}%`);
}
let cache = { k: '', p: null as ReturnType<typeof proposal> | null };
function proposalCache() {
  const k = `${st.minutes}/${st.cat}/${st.picked?.id}/${st.lev}/${JSON.stringify(st.swaps)}`;
  if (cache.k !== k) cache = { k, p: proposal() };
  return cache.p!;
}
(function loop() {
  frame();
  requestAnimationFrame(loop);
})();

const save = () => {
  try {
    const { theme, minutes, lev, swaps, off, done } = st;
    localStorage.setItem('livello2', JSON.stringify({ theme, minutes, lev, swaps, off, done }));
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

let title = '';
function finish() {
  st.screen = 'end';
  st.done.unshift({ name: title, ms: run!.activeMsBeforeSegment, ok: !run!.endedEarly });
  save();
}
/** Modifiche dei dettagli: valgono solo per questa partenza. */
function edit(v: string) {
  const [what, at, by] = v.split(':') as [string, string, string];
  const [bi, i] = at.split('-').map(Number) as [number, number];
  const w = structuredClone(st.draft!) as Workout;
  const b = w.blocks[bi]!;
  const d = Number(by);
  const lim = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
  if (what === 'r') b.rounds = lim(b.rounds + d, 1, 20);
  if (what === 's') b.restBetweenRoundsSec = lim(b.restBetweenRoundsSec + d * 5, 5, 300);
  if (what === 'q') {
    const x = b.steps[i]!;
    if (x.kind === 'reps') x.reps = lim(x.reps + d, 1, 100);
    else x.seconds = lim(x.seconds + d * 5, 5, 600);
  }
  st.draft = w;
}
/** Cambia un esercizio e ricorda la scelta per ogni variante della stessa scala. */
function swap(v: string) {
  const [at, id] = v.split(':') as [string, string];
  const [bi, i] = at.split('-').map(Number) as [number, number];
  st.draft = structuredClone(st.draft!) as Workout;
  st.draft.blocks[bi]!.steps[i]!.exerciseId = id;
  for (const x of SCALES.find((c) => c.includes(id)) ?? []) st.swaps[x] = id;
}

function act(a: string, v: string) {
  const now = performance.now();
  if (a === 'less') return setMinutes(st.minutes - 5);
  if (a === 'more') return setMinutes(st.minutes + 5);
  if (a === 'cat' || a === 'level' || a === 'stop') st.sheet = a;
  if (a === 'shut') st.sheet = '';
  if (a === 'setcat') { st.cat = v as Category; st.picked = null; st.sheet = ''; }
  if (a === 'filter') st.cat = v as Category;
  if (a === 'len') st.len = v;
  if (a === 'theme') st.theme = v;
  if (a === 'setlev') {
    st.lev = v as Lev;
    st.sheet = '';
    if (st.screen === 'detail') st.draft = st.back === 'list' ? adapt(st.picked!) : proposal().workout;
  }
  if (a === 'toggle') st.off = st.off.includes(v) ? st.off.filter((x) => x !== v) : [...st.off, v];
  if (a === 'reset') st.swaps = {};
  if (a === 'history' || a === 'settings') st.screen = a;
  if (a === 'detail') { st.draft = proposal().workout; st.open = ''; st.back = 'home'; st.screen = 'detail'; }
  if (a === 'open') { st.open = st.open === v ? '' : v; bornAt = now; }
  if (a === 'edit') edit(v);
  if (a === 'swap') swap(v);
  if (a === 'leave') { st.screen = st.back; if (st.back === 'list') st.picked = null; }
  if (a === 'list') st.screen = 'list';
  if (a === 'pick') { st.picked = CATALOG.workouts.find((w) => w.id === v)!; st.draft = adapt(st.picked); st.open = ''; st.back = 'list'; st.screen = 'detail'; }
  if (a === 'home') { st.screen = 'home'; run = null; st.picked = null; }
  if (a === 'start') {
    const w = st.screen === 'detail' ? st.draft! : proposal().workout;
    title = w.name;
    run = engine.start(engine.createEngine(compile(w, CATALOG.exercises)), now).state;
    st.screen = 'run';
    void wake(true);
  }
  if (run) {
    if (a === 'pause') { run = engine.pause(run, now).state; st.screen = 'pause'; }
    if (a === 'resume') { run = engine.resume(run, now).state; st.screen = 'run'; }
    if (a === 'reps') run = engine.completeReps(run, now).state;
    if (a === 'again') { run = engine.restartSegment(run, now).state; if (run.status === 'paused') run = engine.resume(run, now).state; st.screen = 'run'; }
    if (a === 'skip') { if (run.status === 'paused') run = engine.resume(run, now).state; run = engine.skip(run, now).state; st.screen = 'run'; if (run.status === 'finished') finish(); }
    if (a === 'end') { run = engine.end(run, now).state; st.sheet = ''; finish(); }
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
