import { describe, expect, it } from 'vitest';
import { compile } from '../../domain/compiler/compile';
import { plannedDurationMs } from '../../domain/compiler/duration';
import { createEngine, start, tick } from '../../domain/engine';
import { DEFAULTS, LIMITS } from '../../domain/model/limits';
import { validateCatalog, validateWorkout } from '../../domain/model/validate';
import { suggest } from '../../domain/suggest';
import { cueFor, DEFAULT_FEEDBACK_SETTINGS } from '../../feedback/cues';
import type { Block, Category, Level, Step } from '../../domain/model/types';
import { CATALOG } from '..';
import { EXERCISES } from '../exercises';
import { WORKOUTS } from '.';

// Copia di docs/CONTENT_PLAN.md v1.1 §3 (durate aggiornate con D-072), scritta a mano.
// Passi: "esercizio 12" = ripetizioni, "esercizio 30s" = tempo.
type BlockRow = [rounds: number, restBetweenRoundsSec: number, steps: string[]];
interface Row {
  id: string;
  name: string;
  category: Category;
  level: Level;
  duration: string;
  filter: '10-15' | '20-30';
  blocks: BlockRow[];
}

const PLAN: Row[] = [
  {
    id: 'corpo-intero-rapido',
    name: 'Corpo intero rapido',
    category: 'full-body',
    level: 'principiante',
    duration: '11:40',
    filter: '10-15',
    blocks: [
      [
        4,
        30,
        [
          'squat 12',
          'flessioni-sulle-ginocchia 8',
          'ponte-glutei 12',
          'scalatore 30s',
          'plank 20s',
        ],
      ],
    ],
  },
  {
    id: 'corpo-intero-completo',
    name: 'Corpo intero completo',
    category: 'full-body',
    level: 'intermedio',
    duration: '22:52',
    filter: '20-30',
    blocks: [
      [
        3,
        30,
        [
          'squat-con-salto 10',
          'flessioni 12',
          'affondi 12',
          'bruco 6',
          'burpee 8',
          'barchetta 30s',
        ],
      ],
      [3, 30, ['scalatore 40s', 'ponte-su-una-gamba 20', 'plank 40s', 'superman 12']],
    ],
  },
  {
    id: 'braccia-e-spalle-base',
    name: 'Braccia e spalle base',
    category: 'parte-alta',
    level: 'principiante',
    duration: '12:30',
    filter: '10-15',
    blocks: [
      [
        5,
        30,
        ['flessioni-sulle-ginocchia 10', 'superman 12', 'flessioni-a-piramide 6', 'plank 30s'],
      ],
    ],
  },
  {
    id: 'parte-alta-forza',
    name: 'Parte alta forza',
    category: 'parte-alta',
    level: 'intermedio',
    duration: '22:49',
    filter: '20-30',
    blocks: [
      [6, 45, ['flessioni 12', 'flessioni-a-piramide 8', 'superman 15', 'bruco 6', 'plank 40s']],
    ],
  },
  {
    id: 'gambe-base',
    name: 'Gambe base',
    category: 'parte-bassa',
    level: 'principiante',
    duration: '12:44',
    filter: '10-15',
    blocks: [
      [4, 30, ['squat 15', 'affondi 12', 'ponte-glutei 15', 'sollevamenti-sui-polpacci 20']],
    ],
  },
  {
    id: 'gambe-di-fuoco',
    name: 'Gambe di fuoco',
    category: 'parte-bassa',
    level: 'avanzato',
    duration: '22:40',
    filter: '20-30',
    blocks: [
      [
        5,
        45,
        [
          'squat 20',
          'affondi 16',
          'squat-con-salto 10',
          'ponte-su-una-gamba 12',
          'sollevamenti-sui-polpacci 25',
        ],
      ],
    ],
  },
  {
    id: 'core-breve',
    name: 'Core breve',
    category: 'core',
    level: 'principiante',
    duration: '13:08',
    filter: '10-15',
    blocks: [
      [4, 30, ['crunch 15', 'sollevamento-gambe 12', 'dead-bug 12', 'plank 30s', 'barchetta 20s']],
    ],
  },
  {
    id: 'core-avanzato',
    name: 'Core avanzato',
    category: 'core',
    level: 'avanzato',
    duration: '24:55',
    filter: '20-30',
    blocks: [
      [
        5,
        30,
        [
          'bicicletta 20',
          'sollevamento-gambe 15',
          'barchetta 40s',
          'plank 45s',
          'scalatore 30s',
          'dead-bug 16',
        ],
      ],
    ],
  },
  {
    id: 'cardio-base',
    name: 'Cardio base',
    category: 'cardio',
    level: 'principiante',
    duration: '12:35',
    filter: '10-15',
    blocks: [[5, 30, ['skip-alto 30s', 'calciata-ai-glutei 30s', 'squat 12', 'scalatore 20s']]],
  },
  {
    id: 'cardio-hiit',
    name: 'Cardio HIIT',
    category: 'cardio',
    level: 'avanzato',
    duration: '21:18',
    filter: '20-30',
    blocks: [
      [
        6,
        40,
        [
          'burpee 8',
          'skip-alto 30s',
          'squat-con-salto 12',
          'scalatore 30s',
          'calciata-ai-glutei 30s',
        ],
      ],
    ],
  },
  {
    id: 'risveglio-mobilita',
    name: 'Risveglio mobilità',
    category: 'mobilita',
    level: 'principiante',
    duration: '13:55',
    filter: '10-15',
    blocks: [
      [
        3,
        15,
        [
          'gatto-e-mucca 45s',
          'cobra 30s',
          'posizione-del-bambino 45s',
          'cane-a-testa-in-giu 30s',
          'affondo-basso 60s',
          'cerchi-con-le-braccia 30s',
        ],
      ],
    ],
  },
  {
    id: 'allungamento-completo',
    name: 'Allungamento completo',
    category: 'mobilita',
    level: 'principiante',
    duration: '20:50',
    filter: '20-30',
    blocks: [
      [
        3,
        20,
        [
          'cerchi-con-le-braccia 45s',
          'gatto-e-mucca 60s',
          'cane-a-testa-in-giu 45s',
          'cobra 45s',
          'affondo-basso 120s',
          'posizione-del-bambino 60s',
        ],
      ],
    ],
  },
];

const FILTERS_SEC = { '10-15': [600, 900], '20-30': [1200, 1800] } as const;

const stepText = (s: Step): string =>
  s.kind === 'reps' ? `${s.exerciseId} ${s.reps}` : `${s.exerciseId} ${s.seconds}s`;
const blockRow = (b: Block): BlockRow => [b.rounds, b.restBetweenRoundsSec, b.steps.map(stepText)];
const toSec = (mmss: string): number => {
  const [m, s] = mmss.split(':').map(Number) as [number, number];
  return m * 60 + s;
};
const byId = (id: string) => {
  const found = WORKOUTS.find((w) => w.id === id);
  if (!found) throw new Error(`workout mancante: ${id}`);
  return found;
};

describe('Catalogo dei workout', () => {
  it('REQ-EX-04: il validatore del dominio accetta il catalogo completo', () => {
    expect(validateCatalog(CATALOG.exercises)).toEqual([]);
    expect(CATALOG.workouts.flatMap((w) => validateWorkout(w, CATALOG.exercises))).toEqual([]);
    expect(Object.keys(CATALOG.exercises)).toEqual(EXERCISES.map((e) => e.id));
    expect(CATALOG.workouts).toBe(WORKOUTS);
  });

  it('REQ-HOME-02: 12 workout con id stabili, almeno 2 per categoria', () => {
    expect(WORKOUTS.map((w) => w.id)).toEqual(PLAN.map((p) => p.id));
    expect(new Set(WORKOUTS.map((w) => w.id)).size).toBe(12);
    const categories: Category[] = [
      'full-body',
      'parte-alta',
      'parte-bassa',
      'core',
      'cardio',
      'mobilita',
    ];
    for (const c of categories) {
      expect(WORKOUTS.filter((w) => w.categories.includes(c)).length, c).toBeGreaterThanOrEqual(2);
    }
  });

  it.each(PLAN)('REQ-EX-04: $id coincide con la tabella del piano', (row) => {
    const w = byId(row.id);
    expect(w.name).toBe(row.name);
    expect(w.categories).toEqual([row.category]);
    expect(w.level).toBe(row.level);
    expect(w.equipment).toBe('tappetino');
    expect(w.countdownSec).toBe(10);
    expect(w.transitionSec).toBe(5);
    expect(w.blocks.map((b) => b.restBetweenStepsSec)).toEqual(row.blocks.map(() => 0));
    expect(w.blocks.map(blockRow)).toEqual(row.blocks);
  });

  it.each(PLAN)('REQ-HOME-03: $id dura $duration ±5 s, filtro $filter min', (row) => {
    const sec = plannedDurationMs(compile(byId(row.id), CATALOG.exercises)) / 1000;
    expect(Math.abs(sec - toSec(row.duration))).toBeLessThanOrEqual(5);
    const [min, max] = FILTERS_SEC[row.filter];
    expect(sec).toBeGreaterThanOrEqual(min);
    expect(sec).toBeLessThanOrEqual(max);
  });

  it('REQ-EX-04: solo i nuovi esercizi in attesa di T-912 restano fuori dai workout', () => {
    const used = new Set(
      WORKOUTS.flatMap((w) => w.blocks.flatMap((b) => b.steps.map((s) => s.exerciseId))),
    );
    // T-910 e T-911 arrivano in PR separate. T-912 deve rimuovere questa lista.
    const pending = [
      'flessioni-lente-in-discesa',
      'flessioni-in-avanti',
      'nuoto-da-proni',
      'plank-inverso',
      'affondi-sul-posto',
      'affondi-saltati',
      'squat-del-gambero',
      'stacco-su-una-gamba',
      'camminata-dei-talloni',
      'polpacci-su-una-gamba',
      'bird-dog',
      'plank-tocco-spalle',
      'barchetta-raccolta',
      'v-up-raccolto',
      'v-up',
      'marcia-ginocchia-alte',
      'scalatore-a-passi',
      'burpee-a-passi',
      'mezza-spaccata',
      'guerriero-iii',
    ].filter((id) => Object.hasOwn(CATALOG.exercises, id));
    expect(EXERCISES.filter((e) => !used.has(e.id)).map((e) => e.id)).toEqual(pending);
    expect(used.size).toBe(27);
  });
});

describe('Conto iniziale di 10 secondi (D-072)', () => {
  it('REQ-WK-04: predefinito 10 s, limiti 0–10', () => {
    expect(DEFAULTS.countdownSec).toBe(10);
    expect(LIMITS.countdownSec).toEqual({ min: 0, max: 10 });
  });

  // Durate reali: a parità di giri, 7 s in più rispetto al conto di 3 s.
  it.each([
    [10, 'cardio-base', [4], 600_000],
    [15, 'parte-alta-forza', [4], 901_000],
    [20, 'core-avanzato', [4], 1_192_000],
    [25, 'cardio-hiit', [7], 1_496_000],
    [30, 'core-avanzato', [6], 1_798_000],
  ])('REQ-SUG-01: %i minuti -> %s', (minutes, id, rounds, plannedMs) => {
    const s = suggest(minutes, WORKOUTS, CATALOG.exercises)!;
    expect(s.base.id).toBe(id);
    expect(s.workout.blocks.map((b) => b.rounds)).toEqual(rounds);
    expect(s.plannedMs).toBe(plannedMs);
    expect(s.deltaMs).toBe(plannedMs - minutes * 60_000);
  });

  it('REQ-PRE-04: un solo annuncio all’inizio, bip solo a 3, 2, 1', () => {
    const engine = createEngine(compile(byId('corpo-intero-rapido'), CATALOG.exercises));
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
