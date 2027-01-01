/* Pagine di prova per Playwright (`?fixture=<nome>`). Non fanno parte dell'app. */
import { useEffect, useReducer, useState } from 'react';
import { compile, type Segment } from '../../../domain/compiler';
import { createEngine } from '../../../domain/engine';
import { exerciseById } from '../../../content/exercises';
import { createFeedback } from '../../../feedback';
import type { AnimationClip, Exercise, Pose, Workout } from '../../../domain/model/types';
import type { RunnerSnapshot } from '../../../runner';
import { createHistoryRepo, DEFAULT_SETTINGS, openDatabase } from '../../../storage';
import { Level } from '../../components';
import { PauseScreen } from '../Pause';
import { PreStartFlow } from '../PreStart';
import { SummaryScreen } from '../Summary';
import { WorkoutSession } from '../Workout';
import { RunScreen } from './RunScreen';

/* Due clip copiate da prototypes/shared/figure.js: il catalogo vero non esiste ancora. */
const plankArms = {
  armN: { ik: [41, 0], bend: -1 },
  armF: { ik: [38, 0], bend: -1 },
  legN: { ik: [-91, 14], bend: 1 },
  legF: { ik: [-93, 14], bend: 1 },
  footN: -70,
  footF: -70,
} as const;
const pushUp: AnimationClip = {
  poses: {
    up: { label: 'Braccia distese', hip: [-8.6, 41.1], torso: 18.4, head: 22, ...plankArms },
    down: { label: 'Petto vicino a terra', hip: [-4.4, 19], torso: 3.4, head: 8, ...plankArms },
  },
  cycle: [
    { pose: 'up', hold: 0.18 },
    { pose: 'down', hold: 0.08 },
  ],
  repsPerCycle: 1,
  mat: true,
  focus: [],
};

const feet = {
  legN: { ik: [2, 5], bend: 1 },
  legF: { ik: [-1, 5], bend: 1 },
  footN: 0,
  footF: 0,
} as const;
const standing: Pose = {
  label: 'In piedi',
  hip: [-2, 90.8],
  torso: 89,
  head: 90,
  armN: { fk: [-92, -88] },
  armF: { fk: [-96, -92] },
  ...feet,
};
const squat: AnimationClip = {
  poses: {
    up: standing,
    down: {
      label: 'Cosce parallele',
      hip: [-25, 51],
      torso: 50,
      head: 70,
      armN: { fk: [8, 6] },
      armF: { fk: [4, 2] },
      ...feet,
    },
  },
  cycle: [
    { pose: 'up', hold: 0.15 },
    { pose: 'down', hold: 0.12 },
  ],
  repsPerCycle: 1,
  mat: false,
  focus: [],
};

const exercise = (
  id: string,
  name: string,
  secondsPerRep: number,
  animation: AnimationClip,
): Exercise => ({
  id,
  name,
  spokenName: name,
  description: name,
  muscles: [],
  instructions: [],
  commonErrors: [],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep,
  animation,
});

export const catalog = {
  flessioni: exercise('flessioni', 'Flessioni', 2.4, pushUp),
  squat: exercise('squat', 'Squat', 2.6, squat),
};

export const exerciseOf = (id: string): Exercise => catalog[id as keyof typeof catalog];

const workout: Workout = {
  id: 'prova',
  name: 'Prova',
  description: 'Prova',
  categories: ['full-body'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: 3,
  transitionSec: 5,
  blocks: [
    {
      rounds: 5,
      steps: [
        { kind: 'reps', exerciseId: 'flessioni', reps: 10 },
        { kind: 'time', exerciseId: 'squat', seconds: 40 },
      ],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 30,
    },
  ],
};

export const timeline = compile(workout, catalog);

/** Snapshot fisso di un segmento della timeline, con la forma prodotta dal runner. */
export function snapshotOf(segment: Segment, progress: number): RunnerSnapshot {
  return {
    state: { ...createEngine(timeline), status: 'running', index: timeline.indexOf(segment) },
    segment,
    remainingMs: segment.durationMs * (1 - progress),
    segmentProgress: progress,
    workoutElapsedMs: 272_000,
    currentRound: segment.round,
  };
}

/** Primo segmento del tipo richiesto nel secondo giro (il countdown è solo all'inizio). */
function find(kind: Segment['kind'], exerciseId: string): Segment {
  const round = kind === 'countdown' ? 1 : 2;
  return timeline.find((s) => s.kind === kind && s.exerciseId === exerciseId && s.round === round)!;
}

export const fixtures = {
  reps: snapshotOf(find('exercise', 'flessioni'), 0.45),
  time: snapshotOf(find('exercise', 'squat'), 0.3),
  transition: snapshotOf(find('transition', 'squat'), 0.4),
  rest: snapshotOf(find('rest', 'flessioni'), 0.2),
  countdown: snapshotOf(find('countdown', 'flessioni'), 0.2),
};

const nothing = () => undefined;

/** "Prima della partenza": testi di prova, nome lungo, storico e segnali muti. */
const described = (id: string): Exercise => ({
  ...exerciseOf(id),
  name: id === 'flessioni' ? 'Flessioni sulle ginocchia' : 'Squat',
  instructions: ['Piedi larghi come le spalle', 'Scendi piano', 'Spingi sui talloni'],
  commonErrors: ['Talloni sollevati', 'Schiena curva'],
});
const silent = { unlock: () => Promise.resolve(), handle: nothing, stop: nothing };
const noHistory = {
  add: () => Promise.resolve(1),
  finish: () => Promise.resolve(),
  list: () => Promise.resolve([]),
};

/** Riepiloghi di prova: allenamento completato e interrotto con "Termina". */
const summaries = {
  summary: { durationMs: 754_000, exercisesCompleted: 10, roundsCompleted: 5, completed: true },
  'summary-ended': {
    durationMs: 272_000,
    exercisesCompleted: 3,
    roundsCompleted: 1,
    completed: false,
  },
} as const;

/** Terzo allenamento della settimana: lunedì, mercoledì e venerdì. */
const SUMMARY_WEEK = {
  count: 3,
  durationMs: 2_100_000,
  days: [true, false, true, false, true, false, false],
};

/** Database separato: le prove non toccano lo storico vero dell'app pubblicata. */
export const SESSION_DB_NAME = 'home-workout-prova';

/** 4 esercizi: 3 s di avvio, poi flessioni (10 rip.) e squat (20 s) per 2 giri. */
const sessionWorkout: Workout = {
  ...workout,
  id: 'prova-sessione',
  name: 'Prova sessione',
  blocks: [
    {
      rounds: 2,
      steps: [
        { kind: 'reps', exerciseId: 'flessioni', reps: 10 },
        { kind: 'time', exerciseId: 'squat', seconds: 20 },
      ],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 20,
    },
  ],
};

const sessionHistory = createHistoryRepo(openDatabase(SESSION_DB_NAME));
const sessionFeedback = createFeedback({ catalog, getSettings: () => DEFAULT_SETTINGS });

/** "Fine" ricarica la pagina di prova: lo storico resta su IndexedDB. */
const reload = () => location.reload();

/** Allenamento vero con storico su IndexedDB. "Inizia" è il tocco richiesto dai browser. */
function SessionPage() {
  // `&countdown=10`: il conto iniziale dei workout del catalogo (D-072).
  const countdown = Number(new URLSearchParams(location.search).get('countdown') ?? 3);
  const [started, start] = useReducer(() => true, false);
  return started ? (
    <WorkoutSession
      workout={{ ...sessionWorkout, countdownSec: countdown }}
      exerciseOf={exerciseOf}
      history={sessionHistory}
      feedback={sessionFeedback}
      onExit={reload}
      autoStart
    />
  ) : (
    <button type="button" onClick={start}>
      Inizia
    </button>
  );
}

/**
 * "Il livello" (`?fixture=level&value=0.5&tone=rest`). Con `&animate` il valore cambia a ogni
 * fotogramma: serve per misurare la fluidità.
 */
function LevelPage() {
  const query = new URLSearchParams(location.search);
  const animate = query.has('animate');
  const [value, setValue] = useState(Number(query.get('value') ?? 0.5));
  const [clicks, click] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    if (!animate) return;
    let frame = requestAnimationFrame(function step(time) {
      setValue((time / 4000) % 1);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [animate]);

  const button = { minWidth: 96, minHeight: 56, border: 0, borderRadius: 14, font: 'inherit' };
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <Level value={value} tone={query.get('tone') === 'rest' ? 'rest' : 'work'}>
        <div
          style={{
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 16,
            boxSizing: 'border-box',
          }}
        >
          <strong style={{ fontSize: 'min(40vw, 28dvh)', fontWeight: 800, lineHeight: 0.85 }}>
            12
          </strong>
          <span style={{ fontSize: 28, fontWeight: 750 }}>Flessioni</span>
          <svg viewBox="0 0 100 60" style={{ flex: 1, minHeight: 0, width: '100%' }} aria-hidden>
            <path d="M10 50 50 30 90 50" fill="none" stroke="var(--l-far)" strokeWidth="6" />
            <path d="M15 45 55 20 85 45" fill="none" stroke="currentColor" strokeWidth="6" />
            <circle cx="55" cy="20" r="6" fill="var(--l-hot)" />
          </svg>
          <div style={{ display: 'flex', gap: 24 }}>
            <button
              type="button"
              onClick={click}
              style={{ ...button, background: 'var(--l-act)', color: 'var(--l-on)' }}
            >
              Pausa
            </button>
            <button type="button" style={{ ...button, background: 'none', color: 'inherit' }}>
              Salta
            </button>
          </div>
          <output>Tocchi: {clicks}</output>
        </div>
      </Level>
    </div>
  );
}

/**
 * Schermata fissa. Per le prove di aspetto: `&exercise=<id>` usa un esercizio vero del catalogo,
 * `&progress=0..1` cambia l'avanzamento e `&remaining=<ms>` il tempo che resta.
 */
function RunPage({ name }: { name: keyof typeof fixtures }) {
  const query = new URLSearchParams(location.search);
  const real = exerciseById(query.get('exercise') ?? '');
  let snapshot: RunnerSnapshot = fixtures[name];
  const progress = query.get('progress');
  if (progress !== null) snapshot = snapshotOf(snapshot.segment!, Number(progress));
  const remaining = query.get('remaining');
  if (remaining !== null) snapshot = { ...snapshot, remainingMs: Number(remaining) };
  return (
    <RunScreen
      snapshot={snapshot}
      exerciseOf={real ? () => real : exerciseOf}
      onPause={nothing}
      onSkip={nothing}
      onCompleteReps={nothing}
      reducedMotion={false}
    />
  );
}

export function FixturePage({ name }: { name: string }) {
  if (name === 'level') return <LevelPage />;
  if (name === 'session') return <SessionPage />;
  if (name === 'pause') {
    // La conferma di "Termina" si apre con il pulsante, come nell'app.
    const real = exerciseById(new URLSearchParams(location.search).get('exercise') ?? '');
    return (
      <PauseScreen
        snapshot={fixtures.reps}
        exerciseOf={real ? () => real : exerciseOf}
        onResume={nothing}
        onRestart={nothing}
        onSkip={nothing}
        onEnd={nothing}
      />
    );
  }
  if (name === 'prestart') {
    return (
      <PreStartFlow
        workout={workout}
        exerciseOf={described}
        history={noHistory}
        feedback={silent}
        onExit={nothing}
      />
    );
  }
  if (name === 'summary' || name === 'summary-ended') {
    return (
      <SummaryScreen
        name="Circuito classico"
        summary={summaries[name]}
        week={SUMMARY_WEEK}
        onExit={nothing}
      />
    );
  }
  // Il caso più alto: serie incomplete, domanda con la nota sugli affondi.
  if (name === 'summary-coach') {
    return (
      <SummaryScreen
        name="Circuito classico"
        summary={summaries.summary}
        week={SUMMARY_WEEK}
        coach={{ incomplete: 2, counted: true, lunges: true }}
        onExit={nothing}
      />
    );
  }
  if (!Object.hasOwn(fixtures, name)) return <p>Pagina di prova sconosciuta</p>;
  return <RunPage name={name as keyof typeof fixtures} />;
}
