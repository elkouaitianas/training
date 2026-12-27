// Serie salvate sul telefono, soglie tarate ed esito. Solo numeri e testo: nessuna immagine.
import type { Reasons, Stats } from '../../src/domain/coach/count';
import { EXERCISES, format, type Thresholds, type View } from '../../src/domain/coach/pose';

export interface Series extends Stats {
  at: string;
  exercise: string;
  view: View;
  model: 'full' | 'lite';
  delegate: 'CPU' | 'GPU';
  source: 'camera' | 'video';
  /** Ripetizioni, o secondi per il plank. */
  counted: number;
  real: number;
  restarts: number;
  /** Vista automatica: conteggio del metodo "Di lato" sugli stessi fotogrammi. */
  before?: number;
  /** Vista automatica: come era girata la persona. */
  seen?: 'fronte' | 'diagonale' | 'lato';
  /** Via quando sei pronto: secondi tra la fotocamera accesa e il via. */
  waited?: number;
  /** Prova "Movimenti liberi": nessuna ripetizione vera. */
  free?: true;
  /** Assente nelle serie salvate prima di T-926. */
  reasons?: Reasons;
}

export const VIEW_NAMES = {
  auto: 'automatica',
  lato: 'di lato',
  diagonale: 'in diagonale',
  fronte: 'di fronte',
};

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const SERIES = 'coach-lab.serie';
const THRESHOLDS = 'coach-lab.soglie';
const DELEGATE = 'coach-lab.calcolo';

/** La scelta del calcolo: GPU finché l'utente non sceglie la CPU. */
export const loadDelegate = (store: Store): Series['delegate'] =>
  store.getItem(DELEGATE) === 'CPU' ? 'CPU' : 'GPU';
export const saveDelegate = (store: Store, value: Series['delegate']): void =>
  store.setItem(DELEGATE, value);

function read(store: Store, key: string): unknown {
  try {
    return JSON.parse(store.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

export const loadSeries = (store: Store): Series[] => {
  const list = read(store, SERIES);
  return Array.isArray(list) ? (list as Series[]) : [];
};
export const saveSeries = (store: Store, series: Series): void =>
  store.setItem(SERIES, JSON.stringify([...loadSeries(store), series]));
export const clearSeries = (store: Store): void => store.removeItem(SERIES);

const allThresholds = (store: Store): Record<string, Thresholds> => {
  const all = read(store, THRESHOLDS);
  return all && typeof all === 'object' ? (all as Record<string, Thresholds>) : {};
};
/** Le soglie tarate per esercizio e vista, se ci sono. */
export const loadThresholds = (store: Store, key: string): Thresholds | null =>
  allThresholds(store)[key] ?? null;
export function saveThresholds(store: Store, key: string, value: Thresholds | null): void {
  const all = allThresholds(store);
  if (value) all[key] = value;
  else delete all[key];
  store.setItem(THRESHOLDS, JSON.stringify(all));
}

export interface Total {
  label: string;
  series: number;
  real: number;
  errors: number;
  outcome: string;
}

/**
 * Esito per esercizio e vista, con le sole serie dalla fotocamera. Ripetizioni: ogni serie entro ±1 e al massimo 2 errori su 50.
 * Plank: ogni tenuta entro ±2 s.
 */
export function totals(list: readonly Series[]): Total[] {
  return EXERCISES.flatMap((exercise) =>
    (Object.keys(VIEW_NAMES) as View[]).flatMap((view) => {
      const group = list.filter(
        (s) => !s.free && s.source === 'camera' && s.exercise === exercise.id && s.view === view,
      );
      if (!group.length) return [];
      const plank = exercise.id === 'plank';
      const real = group.reduce((sum, s) => sum + s.real, 0);
      const errors = group.reduce((sum, s) => sum + Math.abs(s.counted - s.real), 0);
      const limit = plank ? 2 : 1;
      let outcome = 'soglia superata';
      if (group.some((s) => Math.abs(s.counted - s.real) > limit)) outcome = 'soglia non superata';
      // Con meno di 50 ripetizioni gli errori possono ancora rientrare solo se sono al più 2.
      else if (!plank && errors > 2 && errors * 50 > 2 * real) outcome = 'soglia non superata';
      else if (!plank && real < 50) outcome = `da completare (${real} di 50)`;
      return [
        {
          label: `${exercise.name}, ${VIEW_NAMES[view]}`,
          series: group.length,
          real,
          errors,
          outcome,
        },
      ];
    }),
  );
}

const nameOf = (id: string) => EXERCISES.find((e) => e.id === id)?.name ?? id;

/** La vista scelta; in automatica anche quella riconosciuta. Di spalle vale come di fronte. */
export function viewLabel(s: Pick<Series, 'exercise' | 'view' | 'seen'>): string {
  if (!s.seen) return VIEW_NAMES[s.view];
  const back = s.seen === 'fronte' && s.exercise !== 'flessioni' ? ' o di spalle' : '';
  return `${VIEW_NAMES[s.view]} (riconosciuta: ${VIEW_NAMES[s.seen]}${back})`;
}

export const beforeText = (before: number | undefined): string =>
  before === undefined ? '' : ` (metodo di prima ${before})`;

/** Totali delle prove "Movimenti liberi", separati dagli errori delle ripetizioni. */
export function freeTotals(list: readonly Series[]): string[] {
  const groups = new Map<string, Series[]>();
  for (const s of list.filter((s) => s.free && s.source === 'camera')) {
    const label = `${nameOf(s.exercise)}, ${VIEW_NAMES[s.view]}`;
    groups.set(label, [...(groups.get(label) ?? []), s]);
  }
  return [...groups].map(([label, group]) => {
    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
    const before = group.every((s) => s.before !== undefined)
      ? sum(group.map((s) => s.before!))
      : undefined;
    return (
      `Movimenti liberi, ${label}: ${group.length} ${group.length === 1 ? 'prova' : 'prove'}, ` +
      `conteggi falsi ${sum(group.map((s) => s.counted))}${beforeText(before)}`
    );
  });
}

export const waitedText = (waited: number | undefined): string =>
  waited === undefined ? '' : `Via dopo ${waited} s.`;

export function describe(s: Series): string {
  const unit = s.exercise === 'plank' ? ' s' : '';
  const result = s.free
    ? `movimenti liberi, conteggi falsi ${s.counted}${beforeText(s.before)}`
    : `contate ${s.counted}${unit}${beforeText(s.before)}, vere ${s.real}${unit}`;
  return (
    `${nameOf(s.exercise)}, ${viewLabel(s)}: ${result}. ${s.model} ${s.delegate}, ` +
    `${s.source === 'video' ? 'video, fuori dal totale' : s.source}. Visibile ${s.visiblePct}%. ` +
    `Analisi/s ${s.fps} (peggior minuto ${s.fpsWorst}). Riavvii ${s.restarts}. ` +
    `Durata ${s.durationS} s.` +
    (s.waited === undefined ? '' : ` ${waitedText(s.waited)}`)
  );
}

/** Perché i fotogrammi non si sono usati, su una riga. Solo numeri e nomi di parti. */
export function describeReasons(s: Series): string {
  const r = s.reasons;
  if (!r) return '';
  // Flessioni di fronte, e squat, affondi e ponte in automatica: il segnale è un rapporto.
  const ratio =
    s.view === 'fronte' ||
    (s.view === 'auto' && (s.exercise !== 'flessioni' || s.seen === 'fronte'));
  const show = (value: number) => format(value, ratio);
  const thresholds = s.exercise === 'plank' ? [r.hi] : [r.lo, r.hi];
  const rejected = Object.entries(r.rejected ?? {}).map(([why, n]) => `${why} ${n}`);
  return [
    `Fotogrammi: usati ${r.used}%, nessuna persona ${r.none}%`,
    `punti non visibili ${r.hidden}%${r.part ? ` (${r.part})` : ''}`,
    `scheletro ${r.implausible}%, postura ${r.posture}%` +
      (r.view ? `, di testa o di piedi ${r.view}%` : ''),
    r.min === undefined ? 'segnale assente' : `segnale ${show(r.min)} – ${show(r.max!)}`,
    ...(rejected.length ? [`scartate: ${rejected.join(', ')}`] : []),
    `soglie ${thresholds.map(show).join(' e ')}.`,
  ].join('; ');
}

export function toText(list: readonly Series[]): string {
  return [
    'Coach, risultati',
    ...totals(list).map(
      (t) => `${t.label}: ${t.series} serie, errori ${t.errors} su ${t.real}, ${t.outcome}`,
    ),
    ...freeTotals(list),
    '',
    ...list.flatMap((s, i) => [
      `${i + 1}. ${s.at.slice(0, 16).replace('T', ' ')} ${describe(s)}`,
      ...(s.reasons ? [`   ${describeReasons(s)}`] : []),
    ]),
  ].join('\n');
}
