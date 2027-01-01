import { describe, expect, it } from 'vitest';
import { compile } from '../../domain/compiler/compile';
import { plannedDurationMs } from '../../domain/compiler/duration';
import { createEngine, start, tick } from '../../domain/engine';
import { adaptWorkout, scaleOf } from '../../domain/levels';
import { DEFAULTS, LIMITS } from '../../domain/model/limits';
import { LEVELS, validateCatalog, validateWorkout } from '../../domain/model/validate';
import { suggest } from '../../domain/suggest';
import { cueFor, DEFAULT_FEEDBACK_SETTINGS } from '../../feedback/cues';
import type { Category, Step, Workout } from '../../domain/model/types';
import { CATALOG } from '..';
import { EXERCISES } from '../exercises';
import { WORKOUTS, workoutsAt } from '.';

// Copia di docs/T-912-PROPOSTA.md e di docs/tasks/T-930.md, scritta a mano: non deriva dai dati.
// Passo: "principiante | intermedio | avanzato"; senza "|" vale per i tre livelli.
// Quantità: "esercizio 12" = ripetizioni, "esercizio 30s" = tempo.
type Filter = '10-15' | '20-30' | null;

interface Row {
  id: string;
  name: string;
  description: string;
  category: Category;
  /** `null`: la durata non cade in nessuna fascia del filtro (REQ-HOME-03). */
  filter: Filter | readonly [Filter, Filter, Filter];
  rounds: number;
  rest: number | readonly [number, number, number];
  stepRest: number;
  durations: [string, string, string];
  steps: string[];
}

const PLAN: Row[] = [
  {
    id: 'corpo-intero-rapido',
    name: 'Corpo intero rapido',
    description: 'Un circuito breve per allenare tutto il corpo.',
    category: 'full-body',
    filter: '10-15',
    rounds: 4,
    rest: 30,
    stepRest: 0,
    durations: ['10:40', '11:48', '12:48'],
    steps: [
      'squat 10 | squat 12 | squat-del-gambero 8',
      'flessioni-sulle-ginocchia 8 | flessioni 8 | flessioni-in-avanti 8',
      'ponte-glutei 10 | camminata-dei-talloni 4 | camminata-dei-talloni 4',
      'scalatore-a-passi 25s | scalatore 30s | scalatore 35s',
      'plank 20s | plank-tocco-spalle 10 | plank-tocco-spalle 12',
    ],
  },
  {
    id: 'corpo-intero-completo',
    name: 'Corpo intero completo',
    description: 'Un circuito per gambe, parte alta e core.',
    category: 'full-body',
    filter: '20-30',
    rounds: 4,
    rest: 45,
    stepRest: 0,
    durations: ['22:37', '24:01', '24:01'],
    steps: [
      'affondi-sul-posto 10 | affondi-sul-posto 12 | affondi-saltati 12',
      'marcia-ginocchia-alte 40s | bruco 7 | bruco 8',
      'squat 12 | squat 14 | squat-con-salto 10',
      'flessioni-lente-in-discesa 4 | flessioni 12 | flessioni-in-avanti 10',
      'bird-dog 10 | bird-dog 10 | bird-dog 12',
      'ponte-glutei 14 | ponte-su-una-gamba 12 | ponte-su-una-gamba 14',
      'barchetta-raccolta 25s | barchetta 30s | barchetta 35s',
      'scalatore-a-passi 30s | scalatore 35s | scalatore 40s',
    ],
  },
  {
    id: 'braccia-e-spalle-base',
    name: 'Braccia e spalle',
    description: 'Spinte e tenute per braccia, spalle e schiena.',
    category: 'parte-alta',
    filter: '10-15',
    rounds: 4,
    rest: 40,
    stepRest: 0,
    durations: ['12:10', '12:06', '12:34'],
    steps: [
      'cerchi-con-le-braccia 30s',
      'flessioni-sulle-ginocchia 8 | flessioni 8 | flessioni-in-avanti 6',
      'superman 10 | nuoto-da-proni 30s | nuoto-da-proni 35s',
      'plank 25s | plank-tocco-spalle 12 | plank-tocco-spalle 14',
      'posizione-del-bambino 25s',
    ],
  },
  {
    id: 'parte-alta-forza',
    name: 'Petto, spalle e schiena',
    description: 'Più serie per la forza di petto, spalle e schiena.',
    category: 'parte-alta',
    filter: '20-30',
    rounds: 5,
    rest: 45,
    stepRest: 0,
    durations: ['22:05', '21:20', '22:30'],
    steps: [
      'flessioni-lente-in-discesa 4 | flessioni 12 | flessioni-in-avanti 10',
      'superman 12 | nuoto-da-proni 35s | nuoto-da-proni 40s',
      'cane-a-testa-in-giu 30s | flessioni-a-piramide 10 | flessioni-a-piramide 10',
      'bird-dog 12 | bird-dog 10 | bird-dog 10',
      'plank 30s | plank-tocco-spalle 14 | plank-tocco-spalle 16',
      'ponte-glutei 12 | plank-inverso 30s | plank-inverso 35s',
    ],
  },
  {
    id: 'gambe-base',
    name: 'Gambe e glutei',
    description: 'Movimenti per gambe e glutei.',
    category: 'parte-bassa',
    filter: '10-15',
    rounds: 4,
    rest: 35,
    stepRest: 0,
    durations: ['11:07', '12:07', '11:35'],
    steps: [
      'squat 12 | squat 12 | squat-del-gambero 8',
      'affondi-sul-posto 8 | affondi-sul-posto 10 | affondi-saltati 12',
      'sollevamenti-sui-polpacci 18 | polpacci-su-una-gamba 12 | polpacci-su-una-gamba 14',
      'ponte-glutei 10 | camminata-dei-talloni 4 | camminata-dei-talloni 4',
    ],
  },
  {
    id: 'gambe-di-fuoco',
    name: 'Gambe forti e stabili',
    description: 'Volume alto per gambe e glutei.',
    category: 'parte-bassa',
    filter: '20-30',
    rounds: 5,
    rest: 45,
    stepRest: 0,
    durations: ['23:20', '24:50', '24:35'],
    steps: [
      'squat 14 | squat 14 | squat-del-gambero 8',
      'affondi 12 | affondi 14 | affondi-saltati 14',
      'sollevamenti-sui-polpacci 18 | polpacci-su-una-gamba 14 | polpacci-su-una-gamba 16',
      'bird-dog 10 | stacco-su-una-gamba 10 | stacco-su-una-gamba 12',
      'ponte-glutei 12 | ponte-su-una-gamba 12 | ponte-su-una-gamba 12',
      'mezza-spaccata 40s',
    ],
  },
  {
    id: 'core-breve',
    name: 'Addome in azione',
    description: 'Un circuito per addome e stabilità.',
    category: 'core',
    filter: '10-15',
    rounds: 4,
    rest: 30,
    stepRest: 0,
    durations: ['11:44', '12:48', '13:24'],
    steps: [
      'crunch 12 | v-up-raccolto 10 | v-up 10',
      'dead-bug 10 | dead-bug 12 | dead-bug 12',
      'plank 25s | plank-tocco-spalle 12 | plank-tocco-spalle 14',
      'barchetta-raccolta 20s | barchetta 25s | barchetta 30s',
      'bird-dog 8',
    ],
  },
  {
    id: 'core-avanzato',
    name: 'Core e controllo',
    description: 'Molte serie per il core.',
    category: 'core',
    filter: '20-30',
    rounds: 5,
    rest: 40,
    stepRest: 0,
    durations: ['23:35', '25:15', '26:00'],
    steps: [
      'crunch 14 | v-up-raccolto 10 | v-up 10',
      'dead-bug 12',
      'barchetta-raccolta 30s | barchetta 35s | barchetta 35s',
      'bird-dog 10 | bicicletta 20 | bicicletta 22',
      'plank 30s | plank-tocco-spalle 16 | plank-tocco-spalle 16',
      'ponte-glutei 12 | sollevamento-gambe 12 | sollevamento-gambe 12',
      'scalatore-a-passi 25s | scalatore 30s | scalatore 35s',
    ],
  },
  {
    id: 'cardio-base',
    name: 'Cardio rapido',
    description: 'Intervalli per alzare il battito.',
    category: 'cardio',
    filter: '10-15',
    rounds: 4,
    rest: 35,
    stepRest: 0,
    durations: ['10:55', '12:15', '12:55'],
    steps: [
      'marcia-ginocchia-alte 35s | skip-alto 40s | skip-alto 40s',
      'squat 10 | squat 12 | squat-con-salto 10',
      'calciata-ai-glutei 30s | calciata-ai-glutei 35s | calciata-ai-glutei 40s',
      'scalatore-a-passi 30s | scalatore 35s | scalatore 40s',
    ],
  },
  {
    id: 'cardio-hiit',
    name: 'Cardio a intervalli',
    description: 'Intervalli intensi.',
    category: 'cardio',
    filter: '20-30',
    rounds: 5,
    rest: 45,
    stepRest: 10,
    durations: ['24:10', '25:55', '26:00'],
    steps: [
      'skip-alto 40s | skip-alto 40s | skip-alto 45s',
      'squat 12 | squat 14 | squat-con-salto 10',
      'calciata-ai-glutei 35s | calciata-ai-glutei 40s | calciata-ai-glutei 40s',
      'affondi-sul-posto 8 | burpee-a-passi 6 | burpee 8',
      'scalatore-a-passi 35s | scalatore 40s | scalatore 45s',
      'plank 30s | plank-tocco-spalle 16 | plank-tocco-spalle 16',
    ],
  },
  {
    id: 'risveglio-mobilita',
    name: 'Risveglio in movimento',
    description: 'Movimenti lenti per sciogliere schiena, anche e spalle.',
    category: 'mobilita',
    filter: '10-15',
    rounds: 3,
    rest: 15,
    stepRest: 0,
    durations: ['13:25', '13:25', '13:25'],
    steps: [
      'cerchi-con-le-braccia 30s',
      'gatto-e-mucca 40s',
      'cobra 25s | cobra 30s | cobra 35s',
      'posizione-del-bambino 45s | posizione-del-bambino 40s | posizione-del-bambino 35s',
      'cane-a-testa-in-giu 30s',
      'affondo-basso 60s',
    ],
  },
  {
    id: 'allungamento-completo',
    name: 'Mobilità e allungamento',
    description: 'Tenute più lunghe per allungare tutto il corpo.',
    category: 'mobilita',
    filter: '20-30',
    rounds: 3,
    rest: 20,
    stepRest: 0,
    durations: ['22:05', '22:05', '22:05'],
    steps: [
      'cerchi-con-le-braccia 45s',
      'affondo-basso 80s | affondo-basso 80s | guerriero-iii 60s',
      'mezza-spaccata 60s | mezza-spaccata 60s | mezza-spaccata 80s',
      'gatto-e-mucca 60s',
      'cane-a-testa-in-giu 45s',
      'cobra 45s',
      'posizione-del-bambino 60s',
    ],
  },
  {
    id: 'circuito-classico',
    name: 'Circuito classico',
    description: 'Squat, flessioni, schiena e addome.',
    category: 'full-body',
    filter: ['10-15', '10-15', null],
    rounds: 5,
    rest: [45, 45, 30],
    stepRest: 0,
    durations: ['12:35', '14:37.5', '17:47.5'],
    steps: [
      'squat 12 | squat 15 | squat 20',
      'flessioni-sulle-ginocchia 8 | flessioni 10 | flessioni 15',
      'superman 8 | superman 10 | superman 15',
      'crunch 12 | crunch 15 | bicicletta 20',
    ],
  },
];

/** Sostituzioni singole possibili: 195 della proposta e 22 di "Circuito classico". */
const TRIED = 217;
/** W11 e W12 durano uguale ai tre livelli. */
const FAR = LEVELS.flatMap((level) => [
  `${level} mobilita 11: 8:55`,
  `${level} mobilita 20: 22:05`,
]);
const FILTERS_SEC = { '10-15': [600, 900], '20-30': [1200, 1800] } as const;
/** La durata sta nella fascia della scheda; senza fascia, fuori da tutte. */
function expectBand(sec: number, filter: Filter, label?: string): void {
  if (filter === null) {
    for (const [min, max] of Object.values(FILTERS_SEC)) {
      expect(sec < min || sec > max, label).toBe(true);
    }
    return;
  }
  const [min, max] = FILTERS_SEC[filter];
  expect(sec, label).toBeGreaterThanOrEqual(min);
  expect(sec, label).toBeLessThanOrEqual(max);
}
const perLevel = <T>(value: T | readonly [T, T, T], i: number): T =>
  Array.isArray(value) ? (value[i] as T) : (value as T);
const CATEGORIES: Category[] = [
  'full-body',
  'parte-alta',
  'parte-bassa',
  'core',
  'cardio',
  'mobilita',
];

const stepText = (s: Step): string =>
  s.kind === 'reps' ? `${s.exerciseId} ${s.reps}` : `${s.exerciseId} ${s.seconds}s`;
const column = (steps: readonly string[], i: number): string[] =>
  steps.map((s) => s.split(' | ')[i] ?? s);
const seconds = (w: Workout): number => plannedDurationMs(compile(w, CATALOG.exercises)) / 1000;
const mmss = (sec: number): string =>
  `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const stepsOf = (w: Workout): Step[] => w.blocks.flatMap((b) => b.steps);

/** Le 39 versioni, ognuna con la sua riga della tabella. */
const VERSIONS = LEVELS.flatMap((level, i) =>
  PLAN.map((row, n) => ({
    name: `${row.id} ${level}`,
    row,
    level,
    i,
    w: workoutsAt(level)[n]!,
  })),
);

describe('Catalogo dei workout', () => {
  it('REQ-EX-04: il validatore del dominio accetta il catalogo completo', () => {
    expect(validateCatalog(CATALOG.exercises)).toEqual([]);
    expect(VERSIONS.flatMap(({ w }) => validateWorkout(w, CATALOG.exercises))).toEqual([]);
    expect(Object.keys(CATALOG.exercises)).toEqual(EXERCISES.map((e) => e.id));
    expect(CATALOG.workouts).toBe(WORKOUTS);
  });

  it('REQ-HOME-02: 13 workout con id stabili, almeno 2 per categoria, a ogni livello', () => {
    expect(PLAN).toHaveLength(13);
    for (const level of LEVELS) {
      const list = workoutsAt(level);
      expect(list.map((w) => w.id)).toEqual(PLAN.map((p) => p.id));
      expect(new Set(list.map((w) => w.id)).size).toBe(13);
      for (const c of CATEGORIES) {
        expect(list.filter((w) => w.categories.includes(c)).length, c).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('REQ-LEV-01: l’app usa le versioni Principiante', () => {
    expect(WORKOUTS).toEqual(workoutsAt('principiante'));
    expect(WORKOUTS.map((w) => w.level)).toEqual(PLAN.map(() => 'principiante'));
  });

  it.each(VERSIONS)('REQ-EX-04 / REQ-WK-01: $name coincide con la tabella', (v) => {
    const { w, row } = v;
    expect(w.name).toBe(row.name);
    expect(w.description).toBe(row.description);
    expect(w.categories).toEqual([row.category]);
    expect(w.level).toBe(v.level);
    expect(w.equipment).toBe('tappetino');
    expect(w.countdownSec).toBe(10);
    expect(w.transitionSec).toBe(5);
    expect(
      w.blocks.map((b) => [
        b.rounds,
        b.restBetweenRoundsSec,
        b.restBetweenStepsSec,
        b.steps.map(stepText),
      ]),
    ).toEqual([[row.rounds, perLevel(row.rest, v.i), row.stepRest, column(row.steps, v.i)]]);
  });

  it.each(VERSIONS)('REQ-HOME-03 / REQ-WK-05: $name ha la durata prevista', ({ w, row, i }) => {
    const sec = seconds(w);
    expect(mmss(sec)).toBe(row.durations[i]);
    expectBand(sec, perLevel(row.filter, i));
  });

  it('REQ-HOME-03: senza fascia è solo "Circuito classico" avanzato, che dura 17:47', () => {
    const out = VERSIONS.filter(({ w }) =>
      Object.values(FILTERS_SEC).every(([min, max]) => seconds(w) < min || seconds(w) > max),
    );
    expect(out.map((v) => v.name)).toEqual(['circuito-classico avanzato']);
    expect(Math.floor(seconds(out[0]!.w))).toBe(17 * 60 + 47);
  });

  it('REQ-LEV-01: solo "Circuito classico" tiene i suoi esercizi (D-095)', () => {
    expect(VERSIONS.filter(({ w }) => w.keepsExercises).map((v) => v.name)).toEqual(
      LEVELS.map((level) => `circuito-classico ${level}`),
    );
  });

  it('REQ-EX-04: le 39 versioni usano tutti i 47 esercizi', () => {
    const used = new Set(VERSIONS.flatMap(({ w }) => stepsOf(w).map((s) => s.exerciseId)));
    expect(EXERCISES).toHaveLength(47);
    expect([...used].sort()).toEqual(EXERCISES.map((e) => e.id).sort());
  });

  it.each(VERSIONS)('REQ-LEV-01: $name è già adatta al suo livello', ({ w, level }) => {
    expect(adaptWorkout(w, { level, chosen: [] }, CATALOG.exercises)).toEqual(w);
    const ids = stepsOf(w).map((s) => s.exerciseId);
    for (const id of ids) {
      expect(LEVELS.indexOf(CATALOG.exercises[id]!.level), id).toBeLessThanOrEqual(
        LEVELS.indexOf(level),
      );
      const scale = scaleOf(id, CATALOG.exercises);
      expect(
        ids.filter((other) => scale.includes(other)),
        id,
      ).toEqual([id]);
    }
  });

  it.each(VERSIONS)('REQ-WK-02 / REQ-WK-03: $name ha lati pari e cicli interi', ({ w }) => {
    for (const step of stepsOf(w)) {
      const exercise = CATALOG.exercises[step.exerciseId]!;
      if (step.kind === 'reps' && exercise.animation.repsPerCycle === 2) {
        expect(step.reps % 2, step.exerciseId).toBe(0);
      }
      if (['affondo-basso', 'mezza-spaccata', 'guerriero-iii'].includes(step.exerciseId)) {
        expect(step.kind).toBe('time');
        expect(step.kind === 'time' && step.seconds % 20, step.exerciseId).toBe(0);
      }
    }
  });

  it('REQ-LEV-02: ogni singola sostituzione dà un workout valido e nella fascia', () => {
    let tried = 0;
    for (const { w, row, level, i, name } of VERSIONS) {
      stepsOf(w).forEach((step, k) => {
        const scale = scaleOf(step.exerciseId, CATALOG.exercises);
        for (const variant of scale.filter((id) => id !== step.exerciseId)) {
          const changed = adaptWorkout(w, { level, chosen: [variant] }, CATALOG.exercises);
          const label = `${name}: ${step.exerciseId} -> ${variant}`;
          tried += 1;
          expect(
            stepsOf(changed).map((s) => s.exerciseId),
            label,
          ).toEqual(stepsOf(w).map((s, j) => (j === k ? variant : s.exerciseId)));
          expect(validateWorkout(changed, CATALOG.exercises), label).toEqual([]);
          // D-077: a ripetizioni la durata del passo resta, a meno di mezzo ciclo.
          const after = stepsOf(changed)[k]!;
          if (after.kind === 'reps') {
            const from = CATALOG.exercises[step.exerciseId]!;
            const to = CATALOG.exercises[variant]!;
            const unit = to.animation.repsPerCycle;
            expect(after.reps % unit, label).toBe(0);
            const before = step.kind === 'reps' ? step.reps * from.secondsPerRep : step.seconds;
            if (after.reps > unit && after.reps < LIMITS.reps.max) {
              expect(Math.abs(after.reps * to.secondsPerRep - before), label).toBeLessThanOrEqual(
                (unit * to.secondsPerRep) / 2 + 1e-9,
              );
            }
          }
          expectBand(seconds(changed), perLevel(row.filter, i), label);
        }
      });
    }
    expect(tried).toBe(TRIED);
  });
});

describe('"Ho X minuti" sulle 39 versioni (REQ-SUG-01)', () => {
  const MINUTES = Array.from({ length: 21 }, (_, i) => 10 + i);
  // `undefined` = "Qualsiasi categoria".
  const CASES = LEVELS.flatMap((level) =>
    [undefined, ...CATEGORIES].map((category) => ({ level, category })),
  );
  /**
   * Calcolo indipendente su tutti i giri possibili (D-101): il gruppo migliore (0: entro 2 minuti
   * con al massimo 6 giri, o quelli originali; 1: entro 2 minuti; 2: fuori) e, in quel gruppo,
   * la distanza minore.
   */
  const best = (list: readonly Workout[], targetMs: number): [tier: number, dist: number] =>
    list
      .flatMap((w) =>
        Array.from({ length: LIMITS.rounds.max }, (_, i): [number, number] => {
          const rounds = i + 1;
          const dist = Math.abs(
            plannedDurationMs(
              compile({ ...w, blocks: [{ ...w.blocks[0]!, rounds }] }, CATALOG.exercises),
            ) - targetMs,
          );
          const few = rounds <= Math.max(6, w.blocks[0]!.rounds);
          return [dist > 120_000 ? 2 : few ? 0 : 1, dist];
        }),
      )
      .sort((a, b) => a[0] - b[0] || a[1] - b[1])[0]!;

  it.each(CASES)('$level, categoria $category: proposta più vicina da 10 a 30 minuti', (c) => {
    const list = workoutsAt(c.level).filter(
      (w) => c.category === undefined || w.categories.includes(c.category),
    );
    for (const minutes of MINUTES) {
      // Senza storico: la più vicina del gruppo migliore.
      const s = suggest(minutes, workoutsAt(c.level), CATALOG.exercises, c.category)!;
      const [tier, dist] = best(list, minutes * 60_000);
      expect(list).toContain(s.base);
      expect(s.workout.blocks[0]!.rounds).toBeGreaterThanOrEqual(1);
      expect(s.plannedMs).toBe(seconds(s.workout) * 1000);
      expect(s.deltaMs).toBe(s.plannedMs - minutes * 60_000);
      expect(Math.abs(s.deltaMs), `${minutes} min`).toBe(dist);
      expect(s.withinTolerance).toBe(Math.abs(s.deltaMs) <= 120_000);
      if (tier === 0) {
        expect(s.workout.blocks[0]!.rounds, `${minutes} min`).toBeLessThanOrEqual(
          Math.max(6, s.base.blocks[0]!.rounds),
        );
      }
    }
  });

  it('oltre 2 minuti di scarto restano solo questi casi', () => {
    const far = CASES.flatMap(({ level, category }) =>
      MINUTES.flatMap((minutes) => {
        const s = suggest(minutes, workoutsAt(level), CATALOG.exercises, category)!;
        return s.withinTolerance
          ? []
          : [`${level} ${category} ${minutes}: ${mmss(s.plannedMs / 1000)}`];
      }),
    );
    expect(far).toEqual(FAR);
  });
});

describe('Conto iniziale di 10 secondi (D-072)', () => {
  it('REQ-WK-04: predefinito 10 s, limiti 0–10', () => {
    expect(DEFAULTS.countdownSec).toBe(10);
    expect(LIMITS.countdownSec).toEqual({ min: 0, max: 10 });
  });

  // Durate reali: a parità di giri, 7 s in più rispetto al conto di 3 s.
  it.each([
    [10, 'circuito-classico', [4], 597_000],
    [15, 'circuito-classico', [6], 913_000],
    [20, 'cardio-hiit', [4], 1_153_000],
    [25, 'cardio-hiit', [5], 1_450_000],
    [30, 'allungamento-completo', [4], 1_770_000],
  ])('REQ-SUG-01: %i minuti -> %s', (minutes, id, rounds, plannedMs) => {
    const s = suggest(minutes, WORKOUTS, CATALOG.exercises)!;
    expect(s.base.id).toBe(id);
    expect(s.workout.blocks.map((b) => b.rounds)).toEqual(rounds);
    expect(s.plannedMs).toBe(plannedMs);
    expect(s.deltaMs).toBe(plannedMs - minutes * 60_000);
  });

  it('REQ-PRE-04: un solo annuncio all’inizio, bip solo a 3, 2, 1', () => {
    const engine = createEngine(compile(WORKOUTS[0]!, CATALOG.exercises));
    let { state, events } = start(engine, 0);
    const heard: [number, string][] = [];
    for (let now = 0; now < 10_000; now += 100) {
      if (now > 0) ({ state, events } = tick(state, now));
      for (const event of events) {
        const cue = cueFor(event, CATALOG.exercises, DEFAULT_FEEDBACK_SETTINGS);
        if (cue) heard.push([now, cue.speak ?? cue.sound!]);
      }
    }
    expect(heard).toEqual([
      [0, CATALOG.exercises['squat']!.spokenName],
      [7000, 'tick'],
      [8000, 'tick'],
      [9000, 'tick'],
    ]);
  });
});
