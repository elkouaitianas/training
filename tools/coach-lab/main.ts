// Pagina di prova "Coach" (T-925): scelta, fine serie e risultati.
import '../../src/ui/theme/tokens.css';
import '../../src/ui/theme/level.css';
import './style.css';
import { calibrate, createCounter } from './count';
import { h } from './dom';
import { EXERCISES, exerciseById, type Exercise } from './pose';
import {
  clearSeries,
  describe,
  loadSeries,
  loadThresholds,
  saveSeries,
  saveThresholds,
  toText,
  totals,
  VIEW_NAMES,
  type Series,
} from './results';
import { runSession, type Config, type Outcome } from './session';

const root = document.getElementById('app')!;

const choice = {
  exercise: 'squat' as Exercise['id'],
  view: 'lato' as Series['view'],
  model: 'full' as Series['model'],
  delegate: 'CPU' as Series['delegate'],
};
const key = () => `${choice.exercise}.${choice.view}`;

/** Gruppo di pulsanti a scelta singola. */
function options<T extends string>(
  legend: string,
  list: readonly (readonly [T, string])[],
  current: T,
  select: (value: T) => void,
): HTMLElement {
  return h(
    'fieldset',
    {},
    h('legend', {}, legend),
    ...list.map(([value, label]) => {
      const button = h(
        'button',
        {
          type: 'button',
          onclick: () => {
            select(value);
            setup();
            // La pagina si ridisegna: il fuoco resta sul pulsante scelto.
            root.querySelector<HTMLButtonElement>(`[data-value="${value}"]`)?.focus();
          },
        },
        label,
      );
      button.dataset['value'] = value;
      button.setAttribute('aria-pressed', String(value === current));
      return button;
    }),
  );
}

function setup(): void {
  const exercise = exerciseById(choice.exercise);
  const plank = exercise.id === 'plank';
  const saved = loadThresholds(localStorage, key());
  const file = h('input', {
    type: 'file',
    accept: 'video/*',
    className: 'hidden',
    onchange: () => file.files?.[0] && start(file.files[0], false),
  });

  root.replaceChildren(
    h(
      'section',
      { className: 'page' },
      h('h1', {}, 'Coach, pagina di prova'),
      h(
        'p',
        {},
        'Conta le ripetizioni con la fotocamera. Le immagini restano sul telefono e non si salvano.',
      ),
      options(
        'Esercizio',
        EXERCISES.map((e) => [e.id, e.name] as const),
        choice.exercise,
        (v) => (choice.exercise = v),
      ),
      options(
        'Vista',
        [
          ['lato', 'Di lato'],
          ['diagonale', 'In diagonale'],
        ],
        choice.view,
        (v) => (choice.view = v),
      ),
      h('p', { className: 'hint' }, exercise.hint),
      h('button', { className: 'primary', onclick: () => start(null, false) }, 'Avvia fotocamera'),
      h('button', { onclick: () => file.click() }, 'Usa un video'),
      file,
      ...(plank
        ? []
        : [
            h(
              'p',
              { className: 'hint' },
              saved ? `Soglie tarate: ${saved.lo}° e ${saved.hi}°.` : 'Soglie iniziali.',
            ),
            h('button', { onclick: () => start(null, true) }, 'Taratura (5 ripetizioni)'),
          ]),
      ...(saved
        ? [
            h(
              'button',
              {
                onclick: () => {
                  saveThresholds(localStorage, key(), null);
                  setup();
                },
              },
              'Azzera taratura',
            ),
          ]
        : []),
      options(
        'Modello',
        [
          ['full', 'full'],
          ['lite', 'lite'],
        ],
        choice.model,
        (v) => (choice.model = v),
      ),
      options(
        'Calcolo',
        [
          ['CPU', 'CPU'],
          ['GPU', 'GPU'],
        ],
        choice.delegate,
        (v) => (choice.delegate = v),
      ),
      h('button', { onclick: results }, 'Risultati'),
    ),
  );
}

function start(file: File | null, calibration: boolean): void {
  const exercise = exerciseById(choice.exercise);
  const config: Config = {
    exercise,
    thresholds: loadThresholds(localStorage, key()) ?? exercise.thresholds,
    model: choice.model,
    delegate: choice.delegate,
    file,
    calibration,
  };
  const done = (outcome: Outcome | null) => {
    if (!outcome) setup();
    else if (calibration) calibrated(exercise, outcome);
    else finished(exercise, config, outcome);
  };
  runSession(root, config, done, () => start(file, calibration));
}

function calibrated(exercise: Exercise, outcome: Outcome): void {
  const thresholds = calibrate(
    exercise.rest,
    outcome.angles.map(([, angle]) => angle),
  );
  let text = 'Non ho visto abbastanza movimento. Le soglie non cambiano.';
  if (thresholds) {
    saveThresholds(localStorage, key(), thresholds);
    const counter = createCounter(exercise.rest, thresholds);
    for (const [t, angle] of outcome.angles) counter.push(t, angle);
    text =
      `Soglie salvate: ${thresholds.lo}° e ${thresholds.hi}°. ` +
      `Con queste, nella taratura conto ${counter.count} ripetizioni.`;
  }
  root.replaceChildren(
    h(
      'section',
      { className: 'page' },
      h('h1', {}, 'Taratura'),
      h('p', { role: 'status' }, text),
      h('button', { className: 'primary', onclick: setup }, 'Continua'),
    ),
  );
}

function finished(exercise: Exercise, config: Config, outcome: Outcome): void {
  const plank = exercise.id === 'plank';
  let real = outcome.counted;
  const value = h('output', { className: 'real' });
  const error = h('p', { role: 'status' });
  const change = (delta: number) => {
    real = Math.max(0, real + delta);
    value.textContent = String(real);
    const diff = outcome.counted - real;
    error.textContent = `Errore: ${diff > 0 ? '+' : ''}${diff}${plank ? ' s' : ''}`;
  };
  change(0);
  const save = () => {
    const { angles, ...numbers } = outcome;
    void angles; // Servono solo alla taratura.
    saveSeries(localStorage, {
      ...numbers,
      at: new Date().toISOString(),
      exercise: exercise.id,
      view: choice.view,
      model: config.model,
      source: config.file ? 'video' : 'camera',
      real,
    });
    results();
  };
  const step = (delta: number, label: string, name: string) => {
    const button = h('button', { onclick: () => change(delta) }, label);
    button.setAttribute('aria-label', name);
    return button;
  };

  root.replaceChildren(
    h(
      'section',
      { className: 'page' },
      h('h1', {}, `${exercise.name}, ${VIEW_NAMES[choice.view]}`),
      h('p', {}, plank ? `Contati ${outcome.counted} s.` : `Contate ${outcome.counted}.`),
      h('p', {}, plank ? 'Quanti secondi hai tenuto davvero?' : 'Quante ne hai fatte davvero?'),
      h('div', { className: 'stepper' }, step(-1, '−', 'Meno'), value, step(1, '+', 'Più')),
      error,
      h('button', { className: 'primary', onclick: save }, 'Salva'),
      h('button', { onclick: setup }, 'Scarta'),
    ),
  );
}

function results(): void {
  const list = loadSeries(localStorage);
  const status = h('p', { role: 'status' });
  const text = h('textarea', { readOnly: true, className: 'hidden', rows: 8 });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toText(list));
      status.textContent = 'Copiato.';
    } catch {
      // Senza permesso: il testo si seleziona a mano.
      text.value = toText(list);
      text.classList.remove('hidden');
      text.select();
      status.textContent = 'Seleziona il testo e copialo.';
    }
  };
  const clear = () => {
    if (!window.confirm('Cancellare tutte le serie salvate?')) return;
    clearSeries(localStorage);
    results();
  };

  root.replaceChildren(
    h(
      'section',
      { className: 'page' },
      h('h1', {}, 'Risultati'),
      ...(list.length
        ? [
            h(
              'ul',
              {},
              ...totals(list).map((t) =>
                h(
                  'li',
                  { className: 'total' },
                  `${t.label}: ${t.series} serie, errori ${t.errors} su ${t.real}, ${t.outcome}.`,
                ),
              ),
            ),
            h('ol', {}, ...list.map((s) => h('li', {}, describe(s)))),
            h('button', { className: 'primary', onclick: () => void copy() }, 'Copia risultati'),
            status,
            text,
            h('button', { onclick: clear }, 'Cancella tutto'),
          ]
        : [h('p', {}, 'Nessuna serie salvata.')]),
      h('button', { onclick: setup }, 'Indietro'),
    ),
  );
}

setup();
