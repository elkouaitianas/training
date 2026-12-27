// @vitest-environment node
import * as fc from 'fast-check';
import { compile, type Segment } from '../compiler';
import type { Catalog, Exercise, Step, Workout } from '../model';
import {
  coachGiveUp,
  coachLost,
  coachPhase,
  coachReady,
  coachRep,
  coachStill,
  completeReps,
  createEngine,
  end,
  pause,
  remainingMs,
  repsLeft,
  restartSegment,
  resume,
  segmentProgress,
  skip,
  start,
  tick,
  workoutElapsedMs,
  type EngineEvent,
  type EngineState,
  type Result,
} from './index';

const exercise = (id: string): Exercise => ({
  id,
  name: id,
  spokenName: id,
  description: 'd',
  muscles: ['m'],
  instructions: ['i'],
  commonErrors: ['e'],
  level: 'principiante',
  equipment: 'nessuna',
  secondsPerRep: 2,
  animation: { poses: {}, cycle: [], repsPerCycle: 1, mat: false, focus: [] },
});
const catalog: Catalog = { squat: exercise('squat'), plank: exercise('plank') };
const squat = (reps: number): Step => ({ kind: 'reps', exerciseId: 'squat', reps });

/** Timeline di `compile`: countdown 3 s, poi serie separate da una transizione di 5 s. */
function timelineOf(steps: Step[]): Segment[] {
  const workout: Workout = {
    id: 'w',
    name: 'W',
    description: 'd',
    categories: ['full-body'],
    level: 'principiante',
    equipment: 'nessuna',
    countdownSec: 3,
    transitionSec: 5,
    blocks: [{ rounds: 1, steps, restBetweenStepsSec: 0, restBetweenRoundsSec: 0 }],
  };
  return compile(workout, catalog);
}

/** Motore con squat contato, comandato a istanti; registra gli eventi. */
function game(steps: Step[] = [squat(10), squat(10), squat(10), squat(10)], counted = ['squat']) {
  const events: EngineEvent[] = [];
  let state = createEngine(timelineOf(steps), counted);
  const run = (step: (s: EngineState, now: number) => Result, now: number) => {
    const result = step(state, now);
    state = result.state;
    events.push(...result.events);
    return result;
  };
  run(start, 0);
  return {
    events,
    run,
    get state() {
      return state;
    },
    /** Porta al primo esercizio (inizio a 3 s), in attesa. */
    toFirst() {
      run(tick, 3000);
      return this;
    },
    /** Ripetizioni agli istanti dati. */
    reps(...times: number[]) {
      for (const t of times) run(coachRep, t);
      return this;
    },
  };
}
const count = (events: EngineEvent[], type: EngineEvent['type']) =>
  events.filter((e) => e.type === type).length;

describe('REQ-WK-05 / D-090: attesa della posizione', () => {
  it('il segmento contato aspetta "pronto"; gli altri vanno a tempo', () => {
    const g = game();
    expect(coachPhase(g.state)).toBeNull();
    expect(repsLeft(g.state)).toBeNull();
    g.toFirst();
    expect(coachPhase(g.state)).toBe('waiting');
    expect(repsLeft(g.state)).toBe(10);
    expect(segmentProgress(g.state, 30_000)).toBe(0);
    expect(remainingMs(g.state, 30_000)).toBe(20_000);
  });

  it('D-092: 39,9 s attende ancora', () => {
    const g = game().toFirst();
    g.run(tick, 42_900);
    expect(coachPhase(g.state)).toBe('waiting');
    expect(count(g.events, 'COUNTDOWN_SECOND')).toBe(3); // solo quelli del countdown
  });

  it.each([43_000, 43_100])('D-092: a %i ms passa a tempo, dall’inizio dei 40 s', (now) => {
    const g = game().toFirst();
    g.events.length = 0;
    g.run(tick, now);
    expect(coachPhase(g.state)).toBeNull();
    expect(g.events).toEqual([
      { type: 'SEGMENT_STARTED', index: 1, segment: g.state.timeline[1] },
      { type: 'COACH_TIMED' },
    ]);
    expect(g.state.segmentStartAt).toBe(43_000);
    expect(remainingMs(g.state, now)).toBe(20_000 - (now - 43_000));
    expect(workoutElapsedMs(g.state, now)).toBe(now);
    // La serie a tempo dura come oggi.
    g.run(tick, 62_999);
    expect(g.state.index).toBe(1);
    g.run(tick, 63_000);
    expect(g.state.index).toBe(2);
    expect(count(g.events, 'COUNTDOWN_SECOND')).toBe(3);
  });

  it('"pronto" a 39,9 s apre la serie; a 40,1 s è tardi', () => {
    const early = game().toFirst();
    early.run(coachReady, 42_900);
    expect(coachPhase(early.state)).toBe('set');
    const late = game().toFirst();
    late.run(coachReady, 43_100);
    expect(coachPhase(late.state)).toBeNull();
    expect(late.state.segmentStartAt).toBe(43_000);
  });

  it('"rinuncia" passa subito a tempo e conta l’attesa nella durata reale', () => {
    const g = game().toFirst();
    g.run(coachGiveUp, 10_000);
    expect(coachPhase(g.state)).toBeNull();
    expect(g.state.segmentStartAt).toBe(10_000);
    expect(workoutElapsedMs(g.state, 11_000)).toBe(11_000);
  });

  it('"rinuncia" a serie aperta riparte a tempo dall’inizio', () => {
    const g = game().toFirst();
    g.run(coachReady, 4000);
    g.reps(6000, 8000);
    g.run(coachGiveUp, 9000);
    expect(coachPhase(g.state)).toBeNull();
    expect(remainingMs(g.state, 9000)).toBe(20_000);
    expect(workoutElapsedMs(g.state, 9000)).toBe(9000);
  });
});

describe('REQ-RUN-03 / D-090: serie aperta', () => {
  it('le ripetizioni che restano e l’avanzamento seguono il conto, non il tempo', () => {
    const g = game().toFirst();
    g.run(coachReady, 4000);
    g.reps(5000, 6000, 7000);
    expect(repsLeft(g.state)).toBe(7);
    expect(segmentProgress(g.state, 26_000)).toBeCloseTo(0.3);
    expect(remainingMs(g.state, 26_000)).toBe(14_000);
  });

  it('finisce alle ripetizioni fatte, con la durata vera', () => {
    const g = game([squat(2), squat(2)]).toFirst();
    g.run(coachReady, 4000);
    g.reps(5000);
    g.events.length = 0;
    g.reps(6500);
    expect(g.state.index).toBe(2);
    expect(g.state.segmentStartAt).toBe(6500);
    expect(workoutElapsedMs(g.state, 6500)).toBe(6500);
    expect(g.events.map((e) => e.type)).toEqual(['SEGMENT_STARTED']);
    expect(g.state.coach!.incomplete).toEqual([]);
  });

  it('serie lenta di 260 s: nessuna fine a tempo, nessun 3-2-1, storico esatto', () => {
    const g = game([squat(20)]).toFirst();
    g.run(coachReady, 3000);
    g.events.length = 0;
    for (let t = 16_000; t <= 263_000; t += 13_000) {
      g.run(tick, t - 1);
      g.run(coachRep, t);
    }
    expect(g.state.status).toBe('finished');
    expect(g.events).toEqual([{ type: 'FINISHED', completed: true }]);
    expect(workoutElapsedMs(g.state, 999_000)).toBe(263_000);
  });

  it.each([
    [19_900, false],
    [20_000, true],
    [20_100, true],
  ])('%i ms senza ripetizioni: incompleta = %s', (idle, closed) => {
    const g = game().toFirst();
    g.run(coachReady, 4000);
    g.reps(6000);
    g.run(tick, 6000 + idle);
    expect(g.state.index).toBe(closed ? 2 : 1);
    expect(g.state.coach!.incomplete).toEqual(closed ? [1] : []);
    if (closed) expect(g.state.segmentStartAt).toBe(26_000);
    expect(workoutElapsedMs(g.state, 6000 + idle)).toBe(6000 + idle);
  });

  it('senza ripetizioni i 20 s partono da "pronto"', () => {
    const g = game().toFirst();
    g.run(coachReady, 12_000);
    g.run(tick, 31_999);
    expect(g.state.index).toBe(1);
    g.run(tick, 32_000);
    expect(g.state.index).toBe(2);
  });

  it.each([
    [4900, 1],
    [5000, 2],
    [5100, 2],
  ])('manca una ripetizione e ferma dopo %i ms: segmento %i', (idle, index) => {
    const g = game([squat(2), squat(2)]).toFirst();
    g.run(coachReady, 4000);
    g.reps(5000);
    g.run(coachStill, 5000 + idle);
    expect(g.state.index).toBe(index);
    expect(g.state.coach!.incomplete).toEqual([]);
  });

  it('"ferma" non chiude se ne mancano due, né una serie senza ripetizioni', () => {
    const two = game([squat(3)]).toFirst();
    two.run(coachReady, 4000);
    two.reps(5000);
    two.run(coachStill, 12_000);
    expect(repsLeft(two.state)).toBe(2);
    const none = game([squat(1)]).toFirst();
    none.run(coachReady, 4000);
    none.run(coachStill, 12_000);
    expect(none.state.status).toBe('running');
  });

  it.each([
    ['una ripetizione', coachRep, 3],
    ['"pronto"', coachReady, 4],
  ])('persona persa: "ferma" non vale finché non torna con %s', (_name, back, reps) => {
    const g = game([squat(reps)]).toFirst();
    g.run(coachReady, 4000);
    g.reps(5000);
    if (back === coachReady) g.reps(5100, 5200);
    else g.run(coachStill, 5050);
    g.run(coachLost, 6000);
    g.run(coachStill, 11_000);
    expect(g.state.status).toBe('running');
    g.run(back, 12_000);
    g.run(coachStill, 17_000);
    expect(g.state.status).toBe('finished');
  });

  it('persa non ferma i 20 s', () => {
    const g = game().toFirst();
    g.run(coachReady, 4000);
    g.run(coachLost, 5000);
    g.run(tick, 24_000);
    expect(g.state.coach!.incomplete).toEqual([1]);
  });

  it('il tocco chiude la serie, in attesa o aperta, senza segnarla incompleta', () => {
    const waiting = game().toFirst();
    waiting.run(completeReps, 5000);
    expect(waiting.state.index).toBe(2);
    const open = game().toFirst();
    open.run(coachReady, 4000);
    open.run(completeReps, 9000);
    expect(open.state.index).toBe(2);
    expect(open.state.coach!.incomplete).toEqual([]);
    expect(workoutElapsedMs(open.state, 9000)).toBe(9000);
  });
});

describe('D-092: due serie di fila a tempo spengono il Coach', () => {
  it('evento unico, dopo la seconda; da lì tutto a tempo', () => {
    const g = game().toFirst();
    g.run(coachGiveUp, 4000);
    expect(count(g.events, 'COACH_OFF')).toBe(0);
    g.run(tick, 29_000); // dopo serie a tempo e transizione: seconda serie
    expect(coachPhase(g.state)).toBe('waiting');
    g.run(coachGiveUp, 31_000);
    expect(g.events.slice(-2).map((e) => e.type)).toEqual(['SEGMENT_STARTED', 'COACH_OFF']);
    g.run(tick, 56_000);
    expect(g.state.index).toBe(5);
    expect(coachPhase(g.state)).toBeNull();
    g.run(restartSegment, 56_000);
    expect(coachPhase(g.state)).toBeNull();
    g.run(tick, 500_000);
    expect(count(g.events, 'COACH_OFF')).toBe(1);
  });

  it.each([
    ['il tocco', completeReps],
    ['le ripetizioni', coachRep],
  ])('una serie contata chiusa con %s tra le due azzera il conto', (_name, close) => {
    const g = game().toFirst();
    g.run(coachGiveUp, 4000);
    g.run(tick, 29_000);
    g.run(coachReady, 30_000);
    for (let i = 0; i < (close === coachRep ? 10 : 1); i++) g.run(close, 31_000);
    g.run(tick, 36_000);
    g.run(coachGiveUp, 37_000);
    expect(count(g.events, 'COACH_OFF')).toBe(0);
    g.run(tick, 62_000);
    expect(coachPhase(g.state)).toBe('waiting');
  });
});

describe('T-931 round 2: conto delle serie passate a tempo', () => {
  it('"pronto" non basta: due serie rinunciate a serie aperta spengono il Coach', () => {
    const g = game().toFirst();
    g.run(coachReady, 4000);
    g.run(coachGiveUp, 5000);
    g.run(tick, 30_000);
    g.run(coachReady, 31_000);
    g.run(coachGiveUp, 32_000);
    expect(count(g.events, 'COACH_OFF')).toBe(1);
  });

  it.each([
    ['incompleta', tick],
    ['chiusa da "ferma"', coachStill],
  ])('una serie %s azzera il conto', (_name, close) => {
    const g = game([squat(2), squat(2), squat(2)]).toFirst();
    g.run(coachGiveUp, 4000);
    g.run(tick, 13_000); // 4 s a tempo, poi 5 s di transizione
    g.run(coachReady, 14_000);
    g.reps(15_000);
    g.run(close, 35_000);
    g.run(tick, 40_000);
    expect(coachPhase(g.state)).toBe('waiting');
    g.run(coachGiveUp, 41_000);
    expect(count(g.events, 'COACH_OFF')).toBe(0);
    expect(count(g.events, 'COACH_TIMED')).toBe(2);
  });

  it('salta o tocco in attesa non azzerano il conto', () => {
    for (const close of [skip, completeReps]) {
      const g = game().toFirst();
      g.run(coachGiveUp, 4000);
      g.run(tick, 29_000);
      g.run(close, 30_000);
      g.run(tick, 35_000);
      g.run(coachGiveUp, 36_000);
      expect(count(g.events, 'COACH_OFF')).toBe(1);
    }
  });

  it('"ricomincia" sulla stessa serie non vale come seconda serie, ma è detto di nuovo', () => {
    const g = game().toFirst();
    g.run(tick, 43_000);
    g.run(restartSegment, 44_000);
    g.run(tick, 84_000);
    expect(count(g.events, 'COACH_OFF')).toBe(0);
    expect(count(g.events, 'COACH_TIMED')).toBe(2);
  });

  it('la seconda di fila dice solo COACH_OFF', () => {
    const g = game().toFirst();
    g.run(coachGiveUp, 4000);
    g.run(tick, 29_000);
    g.events.length = 0;
    g.run(coachGiveUp, 30_000);
    expect(g.events.map((e) => e.type)).toEqual(['SEGMENT_STARTED', 'COACH_OFF']);
  });

  it('un ingresso arrivato prima del tick non perde il SEGMENT_STARTED del segmento', () => {
    const g = game().toFirst();
    g.run(coachGiveUp, 4000);
    g.run(tick, 28_999);
    g.events.length = 0;
    const { events } = g.run(coachGiveUp, 29_000);
    expect(events.map((e) => e.type)).toEqual(['SEGMENT_STARTED', 'SEGMENT_STARTED', 'COACH_OFF']);
  });
});

describe('REQ-RUN-09: pausa, ripresa, salta, ricomincia e fine', () => {
  it('in pausa i 40 s non scorrono e gli ingressi non contano', () => {
    const g = game().toFirst();
    g.run(pause, 33_000);
    g.run(coachReady, 40_000);
    g.run(coachGiveUp, 40_000);
    expect(coachPhase(g.state)).toBe('waiting');
    g.run(resume, 133_000);
    g.run(tick, 142_999);
    expect(coachPhase(g.state)).toBe('waiting');
    g.run(tick, 143_000);
    expect(coachPhase(g.state)).toBeNull();
    expect(workoutElapsedMs(g.state, 143_000)).toBe(43_000);
  });

  it('in pausa i 20 s e i 5 s non scorrono, la ripetizione non conta', () => {
    const g = game([squat(3), squat(3)]).toFirst();
    g.run(coachReady, 4000);
    g.reps(5000, 6000);
    g.run(pause, 8000);
    g.reps(9000);
    g.run(coachStill, 60_000);
    expect(repsLeft(g.state)).toBe(1);
    g.run(resume, 108_000);
    g.run(coachStill, 110_999);
    expect(g.state.index).toBe(1);
    g.run(tick, 125_999);
    expect(g.state.index).toBe(1);
    g.run(tick, 126_000);
    expect(g.state.coach!.incomplete).toEqual([1]);
  });

  it('fuori serie gli ingressi non cambiano nulla', () => {
    const g = game();
    const before = g.state;
    for (const input of [coachReady, coachRep, coachStill, coachLost, coachGiveUp]) {
      expect(g.run(input, 0).state).toBe(before);
    }
    g.toFirst();
    const waiting = g.state;
    for (const input of [coachRep, coachStill, coachLost]) {
      expect(g.run(input, 4000).state).toBe(waiting);
    }
  });

  it('salta in attesa e in serie aperta', () => {
    const g = game().toFirst();
    g.run(skip, 5000);
    expect(g.state.index).toBe(2);
    g.run(tick, 10_000);
    g.run(coachReady, 11_000);
    g.run(skip, 30_000);
    expect(g.state.index).toBe(4);
    expect(g.state.skipped).toEqual([1, 3]);
    expect(workoutElapsedMs(g.state, 30_000)).toBe(30_000);
  });

  it('salta in pausa: il segmento contato dopo aspetta da zero', () => {
    const g = game([squat(2), squat(2)]).toFirst();
    g.run(tick, 8000);
    g.run(pause, 9000);
    g.run(skip, 20_000);
    g.run(skip, 21_000);
    expect(coachPhase(g.state)).toBe('waiting');
    g.run(resume, 30_000);
    g.run(tick, 69_999);
    expect(coachPhase(g.state)).toBe('waiting');
  });

  it('"ricomincia" rimette in attesa e azzera le ripetizioni, anche dopo il ripiego', () => {
    const g = game().toFirst();
    g.run(coachReady, 4000);
    g.reps(5000);
    g.run(restartSegment, 6000);
    expect(coachPhase(g.state)).toBe('waiting');
    expect(repsLeft(g.state)).toBe(10);
    g.run(coachGiveUp, 7000);
    g.run(restartSegment, 8000);
    expect(coachPhase(g.state)).toBe('waiting');
  });

  it('fine anticipata in serie aperta: durata vera', () => {
    const g = game().toFirst();
    g.run(coachReady, 4000);
    g.reps(18_000, 35_000);
    g.run(end, 50_000);
    expect(g.state.endedEarly).toBe(true);
    expect(workoutElapsedMs(g.state, 60_000)).toBe(50_000);
    expect(coachPhase(g.state)).toBeNull();
    expect(repsLeft(g.state)).toBeNull();
  });

  it('salto dell’orologio dopo lo schermo bloccato: ogni scadenza al suo istante', () => {
    const g = game().toFirst();
    g.events.length = 0;
    g.run(tick, 1_000_000);
    // Serie 1: 40 s + 20 s. Serie 2: idem, poi il Coach è spento e le altre vanno a tempo.
    expect(g.state.status).toBe('finished');
    expect(count(g.events, 'COACH_OFF')).toBe(1);
    expect(workoutElapsedMs(g.state, 1_000_000)).toBe(3000 + 2 * 60_000 + 2 * 20_000 + 3 * 5000);
    const open = game().toFirst();
    open.run(coachReady, 4000);
    open.run(tick, 30_000);
    expect(open.state.coach!.incomplete).toEqual([1]);
    expect(open.state.index).toBe(3);
    expect(coachPhase(open.state)).toBe('waiting');
    expect(open.state.segmentStartAt).toBe(29_000);
  });
});

describe('solo i passi a ripetizioni degli esercizi indicati', () => {
  it('a tempo o non indicato: come senza Coach', () => {
    const steps: Step[] = [
      { kind: 'time', exerciseId: 'squat', seconds: 30 },
      { kind: 'reps', exerciseId: 'plank', reps: 3 },
    ];
    const g = game(steps).toFirst();
    expect(coachPhase(g.state)).toBeNull();
    g.run(tick, 38_000);
    expect(coachPhase(g.state)).toBeNull();
    expect(g.state.index).toBe(3);
  });

  it('senza countdown il primo segmento contato attende già all’avvio', () => {
    const timeline = timelineOf([squat(3)]).slice(1);
    const { state } = start(createEngine(timeline, ['squat']), 0);
    expect(coachPhase(state)).toBe('waiting');
  });

  it('senza esercizi contati non esiste stato del Coach', () => {
    const g = game(undefined, []).toFirst();
    expect('coach' in g.state).toBe(false);
    const before = g.state;
    for (const input of [coachReady, coachRep, coachStill, coachLost, coachGiveUp]) {
      expect(g.run(input, 4000).state).toBe(before);
    }
  });
});

const actions = {
  tick,
  pause,
  resume,
  skip,
  restartSegment,
  completeReps,
  end,
  coachReady,
  coachRep,
  coachStill,
  coachLost,
  coachGiveUp,
};
const command = fc.record({
  action: fc.constantFrom(...(Object.keys(actions) as (keyof typeof actions)[])),
  delta: fc.oneof(fc.integer({ min: 0, max: 6000 }), fc.integer({ min: 0, max: 60_000 })),
});

it('REQ-HIST-01: per ogni sequenza, durata reale = tempo passato meno le pause', async () => {
  await fc.assert(
    fc.property(
      fc.array(fc.integer({ min: 1, max: 4 }), { minLength: 1, maxLength: 5 }),
      fc.array(command, { minLength: 5, maxLength: 80 }),
      (repsList, commands) => {
        const timeline = timelineOf(repsList.map(squat));
        let state = start(createEngine(timeline, ['squat']), 0).state;
        let now = 0;
        let paused = 0;
        let offs = 0;
        for (const { action, delta } of commands) {
          if (state.status === 'paused') paused += delta;
          now += delta;
          const before = state;
          const result = actions[action](state, now);
          // Un'azione che non vale non fa avanzare il tempo: lo fa il tick seguente.
          const after = tick(result.state, now);
          state = after.state;
          offs += count([...result.events, ...after.events], 'COACH_OFF');
          if (coachPhase(state)) {
            // Attesa e serie aperta: nessun 3-2-1, almeno una ripetizione da fare.
            expect(state.lastCountdownSecond).toBeNull();
            expect(repsLeft(state)).toBeGreaterThan(0);
          }
          expect(offs).toBeLessThanOrEqual(1);
          expect(state.index).toBeGreaterThanOrEqual(before.index);
          if (state.status !== 'finished') expect(workoutElapsedMs(state, now)).toBe(now - paused);
          else expect(workoutElapsedMs(state, now)).toBeLessThanOrEqual(now - paused);
        }
      },
    ),
    { numRuns: 300 },
  );
});

it('un tick unico e tick fitti danno lo stesso risultato', async () => {
  await fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 200_000 }),
      fc.integer({ min: 1, max: 3000 }),
      (to, by) => {
        const one = game();
        one.run(tick, to);
        const many = game();
        for (let t = 0; t < to; t += by) many.run(tick, t);
        many.run(tick, to);
        expect(many.state.index).toBe(one.state.index);
        expect(many.state.coach).toEqual(one.state.coach);
        expect(workoutElapsedMs(many.state, to)).toBe(workoutElapsedMs(one.state, to));
      },
    ),
  );
});
