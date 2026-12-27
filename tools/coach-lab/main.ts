// Pagina di prova "Coach" (T-925): scelta, fine serie e risultati.
import '../../src/ui/theme/tokens.css';
import '../../src/ui/theme/level.css';
import './style.css';
import { h } from './dom';
import { pointsText } from '../../src/domain/coach/points';
import {
  EXERCISES,
  exerciseFor,
  format,
  type Exercise,
  type Thresholds,
  type View,
} from '../../src/domain/coach/pose';
import {
  beforeText,
  clearSeries,
  describe,
  freeTotals,
  loadDelegate,
  loadSeries,
  loadThresholds,
  saveDelegate,
  saveSeries,
  saveThresholds,
  toText,
  totals,
  viewLabel,
  waitedText,
  type Series,
} from './results';
import { runSession, type Config, type Outcome, type Points } from './session';

const root = document.getElementById('app')!;

/** La pagina misura la persona a piedi uniti: il passo si fa solo dopo, durante il conto. */
const LUNGE_HINT =
  'Affondi, sul posto o alternati, a passo normale. Prima stai a piedi uniti, fermo. Sul posto ' +
  'fai il passo dopo il “Via”. Alternati: parti dai piedi uniti.';
const choice = {
  exercise: 'squat' as Exercise['id'],
  view: 'auto' as View,
  /** Ripetizioni o "Movimenti liberi". */
  kind: 'rep' as 'rep' | 'free',
  model: 'full' as Series['model'],
  delegate: loadDelegate(localStorage),
};
/** La vista scelta: "di fronte" vale solo per le flessioni, "automatica" non per il plank. */
const view = (): View => {
  if (choice.exercise === 'plank') return choice.view === 'diagonale' ? 'diagonale' : 'lato';
  return choice.view === 'fronte' && choice.exercise !== 'flessioni' ? 'auto' : choice.view;
};
const isFree = () => choice.kind === 'free' && choice.exercise !== 'plank';
const thresholdsFor = (exercise: Exercise, view: View): Thresholds =>
  loadThresholds(localStorage, `${exercise.id}.${view}`) ?? exercise.thresholds;
const AUTO_HINT =
  'Telefono per terra, in verticale, fermo e quasi dritto, di fianco al tappetino e a metà ' +
  'della sua lunghezza, alla distanza che lo spazio permette. Non spostarlo tra un esercizio ' +
  'e l’altro. Se lo spazio è poco, per gli esercizi a terra puoi metterlo in orizzontale.';
const key = () => `${choice.exercise}.${view()}`;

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
  const exercise = exerciseFor(choice.exercise, view());
  const plank = exercise.id === 'plank';
  const automatic = view() === 'auto';
  const saved = automatic ? null : loadThresholds(localStorage, key());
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
          ...(plank ? [] : [['auto', 'Automatica'] as const]),
          ['lato', 'Di lato'],
          ['diagonale', 'In diagonale'],
          ...(exercise.id === 'flessioni' ? [['fronte', 'Di fronte'] as const] : []),
        ],
        view(),
        (v) => (choice.view = v),
      ),
      h('p', { className: 'hint' }, automatic ? AUTO_HINT : exercise.hint),
      ...(automatic && exercise.id === 'affondi'
        ? [h('p', { className: 'hint' }, LUNGE_HINT)]
        : []),
      ...(plank
        ? []
        : [
            options(
              'Prova',
              [
                ['rep', 'Ripetizioni'],
                ['free', 'Movimenti liberi'],
              ],
              choice.kind,
              (v) => (choice.kind = v),
            ),
          ]),
      h('button', { className: 'primary', onclick: () => start(null, false) }, 'Avvia fotocamera'),
      h('button', { onclick: () => file.click() }, 'Usa un video'),
      file,
      ...(plank || automatic
        ? []
        : [
            h(
              'p',
              { className: 'hint' },
              saved
                ? `Soglie tarate: ${format(saved.lo, exercise.front)} e ${format(saved.hi, exercise.front)}.`
                : 'Soglie iniziali.',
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
          ['lite', 'lite, meno preciso'],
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
        (v) => {
          choice.delegate = v;
          saveDelegate(localStorage, v);
        },
      ),
      h('button', { onclick: results }, 'Risultati'),
    ),
  );
}

function start(file: File | null, calibration: boolean): void {
  const exercise = exerciseFor(choice.exercise, view());
  const front = exerciseFor('flessioni', 'fronte');
  const config: Config = {
    exercise,
    view: view(),
    // In automatica il confronto usa il metodo "Di lato" con le sue soglie.
    thresholds: thresholdsFor(exercise, view() === 'auto' ? 'lato' : view()),
    front: thresholdsFor(front, 'fronte'),
    free: !calibration && isFree(),
    model: choice.model,
    delegate: choice.delegate,
    file,
    calibration,
  };
  const done = (outcome: Outcome | null, points?: Points) => {
    if (!outcome) setup();
    else if (calibration) calibrated(exercise, outcome);
    else finished(exercise, config, outcome, points!);
  };
  runSession(root, config, done, () => start(file, calibration));
}

function calibrated(exercise: Exercise, outcome: Outcome): void {
  const { thresholds } = outcome;
  if (thresholds) saveThresholds(localStorage, key(), thresholds);
  root.replaceChildren(
    h(
      'section',
      { className: 'page' },
      h('h1', {}, 'Taratura'),
      h(
        'p',
        { role: 'status' },
        thresholds
          ? `Soglie salvate: ${format(thresholds.lo, exercise.front)} e ${format(thresholds.hi, exercise.front)}.`
          : 'Non ho contato 5 ripetizioni complete. Le soglie restano quelle di prima.',
      ),
      ...(thresholds
        ? []
        : [h('button', { onclick: () => start(null, true) }, 'Ripeti la taratura')]),
      h('button', { className: 'primary', onclick: setup }, 'Continua'),
    ),
  );
}

/** "Salva i punti della serie": il file si scarica solo con il tocco, e non parte da nessuna parte. */
function savePoints(
  exercise: Exercise,
  config: Config,
  outcome: Outcome,
  points: Points,
  real: () => number | null,
): HTMLElement[] {
  const onclick = () => {
    const value = real();
    const text = pointsText({
      exercise: exercise.id,
      view: config.view,
      ...(outcome.seen && { seen: outcome.seen }),
      model: config.model,
      delegate: outcome.delegate,
      counted: outcome.counted,
      ...(outcome.before !== undefined && { before: outcome.before }),
      ...(value !== null && { real: value }),
      ...points,
    });
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    h('a', { href: url, download: `coach-punti-${exercise.id}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  return [
    h('button', { onclick }, 'Salva i punti della serie'),
    h('p', { className: 'hint' }, 'Solo le posizioni del corpo, nessuna immagine.'),
  ];
}

function finished(exercise: Exercise, config: Config, outcome: Outcome, points: Points): void {
  const plank = exercise.id === 'plank';
  const store = (real: number) => {
    const { thresholds, ...numbers } = outcome;
    void thresholds; // Serve solo alla taratura.
    saveSeries(localStorage, {
      ...numbers,
      at: new Date().toISOString(),
      exercise: exercise.id,
      view: config.view,
      model: config.model,
      source: config.file ? 'video' : 'camera',
      real,
      ...(config.free && { free: true }),
    });
    results();
  };
  const title = h(
    'h1',
    {},
    `${exercise.name}, ${viewLabel({ exercise: exercise.id, view: config.view, ...(outcome.seen && { seen: outcome.seen }) })}`,
  );
  // Movimenti liberi: il numero vero è 0 e non si chiede.
  if (config.free) {
    root.replaceChildren(
      h(
        'section',
        { className: 'page' },
        title,
        h(
          'p',
          {},
          `Movimenti liberi. Conteggi falsi: ${outcome.counted}${beforeText(outcome.before)}.`,
        ),
        h('button', { className: 'primary', onclick: () => store(0) }, 'Salva'),
        h('button', { onclick: setup }, 'Scarta'),
        ...savePoints(exercise, config, outcome, points, () => 0),
      ),
    );
    return;
  }
  const error = h('p', { role: 'status' });
  // Parte vuoto: un errore 0 deve essere una scelta, non un tocco distratto su "Salva".
  const real = h('input', {
    type: 'number',
    min: '0',
    inputMode: 'numeric',
    className: 'real',
    placeholder: '?',
    oninput: () => show(),
  });
  real.setAttribute('aria-label', 'Numero vero');
  const chosen = (): number | null =>
    real.value === '' ? null : Math.max(0, Math.round(Number(real.value)));
  const save = h('button', {
    className: 'primary',
    onclick: () => {
      const value = chosen();
      if (value !== null) store(value);
    },
  });
  save.textContent = 'Salva';
  const show = () => {
    const value = chosen();
    save.disabled = value === null;
    if (value === null) {
      error.textContent = 'Scrivi il numero, oppure tocca + o −.';
      return;
    }
    const diff = outcome.counted - value;
    error.textContent = `Errore: ${diff > 0 ? '+' : ''}${diff}${plank ? ' s' : ''}`;
  };
  const step = (delta: number, label: string, name: string) => {
    // Dal campo vuoto il primo tocco scrive il numero contato.
    const onclick = () => {
      const value = chosen();
      real.value = String(value === null ? outcome.counted : Math.max(0, value + delta));
      show();
    };
    const button = h('button', { onclick }, label);
    button.setAttribute('aria-label', name);
    return button;
  };
  show();

  root.replaceChildren(
    h(
      'section',
      { className: 'page' },
      title,
      h(
        'p',
        {},
        plank
          ? `Contati ${outcome.counted} s.`
          : `Contate ${outcome.counted}${beforeText(outcome.before)}.`,
      ),
      ...(outcome.waited === undefined ? [] : [h('p', {}, waitedText(outcome.waited))]),
      h('p', {}, plank ? 'Quanti secondi hai tenuto davvero?' : 'Quante ne hai fatte davvero?'),
      h('div', { className: 'stepper' }, step(-1, '−', 'Meno'), real, step(1, '+', 'Più')),
      error,
      save,
      h('button', { onclick: setup }, 'Scarta'),
      ...savePoints(exercise, config, outcome, points, chosen),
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
              ...freeTotals(list).map((text) => h('li', { className: 'total' }, `${text}.`)),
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
