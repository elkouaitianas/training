// @vitest-environment node
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import { compile, plannedDurationMs, type Segment } from '../compiler';
import {
  LIMITS,
  validateCatalog,
  validateWorkout,
  type Catalog,
  type Pose,
  type Workout,
  type Step,
} from '../model';
import {
  createEngine,
  start,
  tick,
  pause,
  resume,
  skip,
  restartSegment,
  completeReps,
  end,
  currentSegment,
  remainingMs,
  segmentProgress,
  workoutElapsedMs,
  type EngineEvent,
} from './index';

const options = { numRuns: 200 };
const pose: Pose = {
  label: 'In piedi',
  hip: [0, 50],
  torso: 90,
  head: 90,
  footN: 0,
  footF: 0,
  armN: { fk: [0, 0] },
  armF: { fk: [0, 0] },
  legN: { fk: [90, 90] },
  legF: { fk: [90, 90] },
};

function validatedTimeline(workout: Workout, msPerRep: number) {
  const catalog: Catalog = {
    squat: {
      id: 'squat',
      name: 'Squat',
      spokenName: 'Squat',
      description: 'Squat libero',
      muscles: ['Gambe'],
      instructions: ['Piega le ginocchia'],
      commonErrors: ['Sollevare i talloni'],
      level: 'principiante',
      equipment: 'nessuna',
      secondsPerRep: msPerRep / 1000,
      animation: {
        poses: { a: pose, b: { ...pose, label: 'In basso', hip: [0, 30] } },
        cycle: [
          { pose: 'a', hold: 0 },
          { pose: 'b', hold: 0 },
        ],
        repsPerCycle: 1,
        mat: false,
        focus: [],
      },
    },
  };
  assert.deepEqual(validateCatalog(catalog), []);
  assert.deepEqual(validateWorkout(workout, catalog), []);
  return compile(workout, catalog);
}

const base: Workout = {
  id: 'w',
  name: 'Gambe',
  description: 'Squat',
  categories: ['parte-bassa'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: 3,
  transitionSec: 3,
  blocks: [],
};
const step: fc.Arbitrary<Step> = fc.oneof(
  fc.record({
    kind: fc.constant('reps'),
    exerciseId: fc.constant('squat'),
    reps: fc.integer(LIMITS.reps),
  }),
  fc.record({
    kind: fc.constant('time'),
    exerciseId: fc.constant('squat'),
    seconds: fc.integer(LIMITS.seconds),
  }),
);
const block = fc.record({
  rounds: fc.integer({ min: 1, max: 5 }),
  steps: fc.array(step, { minLength: 1, maxLength: 5 }),
  restBetweenStepsSec: fc.integer(LIMITS.restBetweenStepsSec),
  restBetweenRoundsSec: fc.integer(LIMITS.restBetweenRoundsSec),
});
const scenario = fc.record({
  msPerRep: fc.integer({
    min: LIMITS.secondsPerRep.min * 1000,
    max: LIMITS.secondsPerRep.max * 1000,
  }),
  countdownSec: fc.integer(LIMITS.countdownSec),
  transitionSec: fc.integer(LIMITS.transitionSec),
  blocks: fc.array(block, { minLength: 1, maxLength: 3 }),
});
function timelineFor({
  msPerRep,
  ...fields
}: Pick<Workout, 'countdownSec' | 'transitionSec' | 'blocks'> & { msPerRep: number }) {
  return validatedTimeline({ ...base, ...fields }, msPerRep);
}

// Il seme fa parte del controesempio. Il numero di tick dipende dalla durata prevista.
function play(timeline: Segment[], seed: number) {
  const duration = plannedDurationMs(timeline);
  const initial = start(createEngine(timeline), 0);
  let state = initial.state;
  const events = [...initial.events];
  let now = 0;
  while (now < duration) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    now = Math.min(duration, now + 1 + (seed % 5000));
    const result = tick(state, now);
    state = result.state;
    events.push(...result.events);
    assert.equal(state.status, now === duration ? 'finished' : 'running');
  }
  assert.equal(state.lastCountdownSecond, null);
  assert.equal(state.pausedAt, null);
  const after = tick(state, now + 1);
  assert.equal(after.state, state);
  assert.deepEqual(after.events, []);
  return { state, events };
}

it('REQ-WK-05 / REQ-RUN-10 P1: fine unica alla durata prevista', async () => {
  await fc.assert(
    fc.property(scenario, fc.integer(), (input, seed) => {
      const timeline = timelineFor(input);
      const { state, events } = play(timeline, seed);
      const duration = plannedDurationMs(timeline);
      assert.equal(workoutElapsedMs(state, duration), duration);
      assert.deepEqual(
        events.filter((e) => e.type === 'FINISHED'),
        [{ type: 'FINISHED', completed: true }],
      );
    }),
    options,
  );
});

// Costruisci gli eventi dalla durata. Ogni intervallo di un secondo anche parziale conta.
function reference(timeline: Segment[]) {
  const events: EngineEvent[] = [];
  for (const [index, segment] of timeline.entries()) {
    events.push({ type: 'SEGMENT_STARTED', index, segment });
    if (segment.durationMs > 2000) events.push({ type: 'COUNTDOWN_SECOND', secondsLeft: 3 });
    if (segment.durationMs > 1000) events.push({ type: 'COUNTDOWN_SECOND', secondsLeft: 2 });
    events.push({ type: 'COUNTDOWN_SECOND', secondsLeft: 1 });
  }
  events.push({ type: 'FINISHED', completed: true });
  return events;
}

it('REQ-AUD-01 P2: stessi eventi con tick irregolari e con un solo salto', async () => {
  await fc.assert(
    fc.property(scenario, fc.integer(), (input, seed) => {
      const timeline = timelineFor(input);
      const expected = reference(timeline);
      assert.deepEqual(play(timeline, seed).events, expected);
      const initial = start(createEngine(timeline), 0);
      const final = tick(initial.state, plannedDurationMs(timeline));
      assert.deepEqual([...initial.events, ...final.events], expected);
    }),
    options,
  );
});

const actions = { tick, pause, resume, skip, restartSegment, completeReps, end };
const names = Object.keys(actions) as (keyof typeof actions)[];
const interventions = ['pause', 'skip', 'restartSegment', 'completeReps', 'end'] as const;
const command = fc.record({
  action: fc.constantFrom(...names),
  delta: fc.oneof(fc.integer({ min: 0, max: 2000 }), fc.integer({ min: 0, max: 60000 })),
});

it('REQ-RUN-09 / REQ-RUN-10 P3: invarianti per sequenze di azioni', async () => {
  await fc.assert(
    fc.property(
      scenario,
      fc.integer({ min: 0, max: 1000000 }),
      fc.array(command, { minLength: 10, maxLength: 60 }),
      (input, origin, commands) => {
        const timeline = timelineFor(input);
        // L'istante di avvio varia: il motore non deve dipendere da un orologio che parte da 0.
        const initial = start(createEngine(timeline), origin);
        let state = initial.state;
        let now = origin;
        let active = 0;
        let elapsed = 0;
        let finishes = 0;
        let lastStarted = -1;
        let endedEarly = false;
        // Ogni SEGMENT_STARTED ripete l'indice (restart) o passa al successivo. Nessun salto.
        function observe(events: EngineEvent[]) {
          for (const event of events) {
            if (event.type === 'FINISHED') {
              finishes++;
              endedEarly = !event.completed;
            }
            if (event.type !== 'SEGMENT_STARTED') continue;
            assert.ok(event.index === lastStarted || event.index === lastStarted + 1);
            lastStarted = event.index;
          }
        }
        observe(initial.events);
        // Forza una fine e prova tutte le azioni successive, anche per sequenze senza end.
        const tail = (['end', ...names] as const).map((action) => ({ action, delta: 1 }));
        for (const { action, delta } of [...commands, ...tail]) {
          now += delta;
          if (state.status === 'running') active += delta;
          const previous = state;
          const result = actions[action](previous, now);
          state = result.state;
          if (previous.status === 'finished') {
            assert.equal(state, previous);
            assert.deepEqual(result.events, []);
          }
          observe(result.events);
          assert.equal(finishes, state.status === 'finished' ? 1 : 0);
          const segment = timeline[state.index];
          assert.ok(segment);
          assert.equal(currentSegment(state), state.status === 'finished' ? null : segment);
          if (state.status !== 'finished') assert.equal(state.index, lastStarted);
          const remaining = remainingMs(state, now);
          const progress = segmentProgress(state, now);
          assert.ok(remaining >= 0 && remaining <= segment.durationMs);
          assert.ok(progress >= 0 && progress <= 1);
          if (state.status === 'finished') {
            assert.equal(progress, 1);
            assert.equal(remaining, 0);
          }
          // Stati impossibili: la pausa e solo la pausa ha pausedAt; finished non ha residui.
          assert.equal(state.pausedAt !== null, state.status === 'paused');
          assert.equal(state.endedEarly, endedEarly);
          if (state.status === 'finished') assert.equal(state.lastCountdownSecond, null);
          const next = workoutElapsedMs(state, now);
          assert.ok(next >= elapsed && next <= active);
          if (previous.status === 'finished') assert.equal(next, elapsed);
          // Dopo un tick il tempo attivo è esatto: nessun tempo perso, nessuna pausa contata.
          const ticked = tick(state, now);
          observe(ticked.events);
          state = ticked.state;
          if (state.status !== 'finished') assert.equal(workoutElapsedMs(state, now), active);
          elapsed = workoutElapsedMs(state, now);
          assert.ok(elapsed >= next);
        }
        assert.equal(finishes, 1);
      },
    ),
    options,
  );
});

it('REQ-AUD-01 P2: gli eventi dovuti all avvio escono subito, a qualunque istante', async () => {
  await fc.assert(
    fc.property(scenario, fc.integer({ min: 0, max: 1000000 }), (input, origin) => {
      const timeline = timelineFor(input);
      const first = timeline[0];
      assert.ok(first);
      const initial = start(createEngine(timeline), origin);
      const k = Math.ceil(first.durationMs / 1000);
      const due: EngineEvent[] =
        k === 1 || k === 2 || k === 3 ? [{ type: 'COUNTDOWN_SECOND', secondsLeft: k }] : [];
      assert.deepEqual(initial.events, [
        { type: 'SEGMENT_STARTED', index: 0, segment: first },
        ...due,
      ]);
      assert.equal(remainingMs(initial.state, origin), first.durationMs);
      assert.equal(remainingMs(initial.state, origin + 1), first.durationMs - 1);
    }),
    options,
  );
});

it('REQ-RUN-14 P4: la pausa conserva il tempo residuo', async () => {
  await fc.assert(
    fc.property(scenario, fc.nat(), fc.nat(), (input, offset, gap) => {
      const timeline = timelineFor(input);
      const t1 = offset % plannedDurationMs(timeline);
      const t2 = t1 + gap;
      const running = start(createEngine(timeline), 0).state;
      const before = tick(running, t1).state;
      const paused = pause(running, t1).state;
      const resumed = resume(paused, t2).state;
      assert.equal(paused.status, 'paused');
      assert.equal(resumed.status, 'running');
      assert.equal(resumed.index, before.index);
      const expected = remainingMs(before, t1);
      assert.equal(remainingMs(paused, t1), expected);
      assert.equal(remainingMs(paused, t2), expected);
      assert.equal(remainingMs(resumed, t2), expected);
      assert.equal(workoutElapsedMs(resumed, t2), t1);
    }),
    options,
  );
});

// Due giri garantiscono un successore per ognuna delle quattro fasi.
// 1200 ms distingue il limite superiore del countdown da un arrotondamento.
for (const target of [
  { kind: 'reps', exerciseId: 'squat', reps: 1 },
  { kind: 'time', exerciseId: 'squat', seconds: 5 },
] as const) {
  const timeline = validatedTimeline(
    {
      ...base,
      blocks: [{ rounds: 2, steps: [target], restBetweenStepsSec: 0, restBetweenRoundsSec: 5 }],
    },
    1200,
  );
  it('REQ-AUD-01 P2: soglie di secondo per ' + target.kind, () => {
    assert.deepEqual(play(timeline, 135).events, reference(timeline));
  });
  for (const kind of ['countdown', 'exercise', 'rest', 'transition'] as const) {
    const index = timeline.findIndex((s) => s.kind === kind);
    const at = plannedDurationMs(timeline.slice(0, index));
    for (const status of ['running', 'paused'] as const) {
      it.each(names)(
        `REQ-RUN-09 tabella fase × azione: ${status} × ${kind} × ${target.kind} × %s`,
        (action) => {
          const running = tick(start(createEngine(timeline), 0).state, at + 1).state;
          const before = status === 'running' ? running : pause(running, at + 1).state;
          assert.equal(before.index, index);
          assert.equal(before.status, status);
          const now = at + 2;
          const { state, events } = actions[action](before, now);
          const active = status === 'paused' ? at + 1 : now;
          assert.equal(workoutElapsedMs(state, now), active);
          const completes =
            action === 'completeReps' &&
            status === 'running' &&
            kind === 'exercise' &&
            target.kind === 'reps';
          if (action === 'skip' || action === 'restartSegment' || completes) {
            const next = action === 'restartSegment' ? index : index + 1;
            const segment = timeline[next];
            assert.ok(segment);
            assert.equal(state.index, next);
            assert.equal(state.status, status);
            assert.equal(remainingMs(state, now), segment.durationMs);
            const started: EngineEvent = { type: 'SEGMENT_STARTED', index: next, segment };
            const due: EngineEvent[] =
              segment.durationMs <= 3000
                ? [{ type: 'COUNTDOWN_SECOND', secondsLeft: segment.durationMs <= 2000 ? 2 : 3 }]
                : [];
            if (status === 'paused') {
              assert.deepEqual(events, [started]);
              const resumed = resume(state, now + 100);
              assert.deepEqual(resumed.events, [{ type: 'RESUMED' }]);
              assert.deepEqual(tick(resumed.state, now + 101).events, due);
            } else {
              assert.deepEqual(events, [started, ...due]);
            }
          } else if (action === 'end') {
            assert.equal(state.status, 'finished');
            assert.deepEqual(events, [{ type: 'FINISHED', completed: false }]);
          } else if (action === 'pause' && status === 'running') {
            assert.equal(state.status, 'paused');
            assert.deepEqual(events, [{ type: 'PAUSED' }]);
          } else if (action === 'resume' && status === 'paused') {
            assert.equal(state.status, 'running');
            assert.deepEqual(events, [{ type: 'RESUMED' }]);
          } else {
            assert.equal(state, before);
            assert.deepEqual(events, []);
          }
        },
      );
    }
  }
}

it('REQ-AUD-01 / REQ-RUN-10 P5: ogni intervento conserva gli eventi del tick e chiude a fine', async () => {
  await fc.assert(
    fc.property(
      scenario,
      fc.nat(),
      fc.boolean(),
      fc.constantFrom(...interventions),
      fc.oneof(fc.integer({ min: 0, max: 5000 }), fc.integer({ min: 0, max: 2000000 })),
      (input, offset, nearEnd, action, gap) => {
        const timeline = timelineFor(input);
        const duration = plannedDurationMs(timeline);
        // Metà dei casi parte negli ultimi 4 s: lì il conto alla rovescia è già attivo.
        const t0 = nearEnd ? Math.max(0, duration - 1 - (offset % 4000)) : offset % (duration + 1);
        const state = tick(start(createEngine(timeline), 0).state, t0).state;
        const now = t0 + gap;
        // Riferimento indipendente: il tick fino a now, poi l'azione. L'azione non perde nulla.
        const ticked = tick(state, now);
        const result = actions[action](state, now);
        if (state.status === 'finished') {
          assert.equal(result.state, state);
          assert.deepEqual(result.events, []);
        } else if (ticked.state.status === 'finished') {
          assert.deepEqual(result, ticked);
          assert.equal(result.state.endedEarly, false);
        } else {
          assert.deepEqual(result.events.slice(0, ticked.events.length), ticked.events);
        }
        if (result.state.status === 'finished') {
          assert.equal(result.state.lastCountdownSecond, null);
          assert.equal(result.state.pausedAt, null);
        }
        assert.equal(result.events.filter((e) => e.type === 'FINISHED').length <= 1, true);
      },
    ),
    options,
  );
});

it('REQ-RUN-09 P5: un solo salto oltre la fine termina con FINISHED completed true', async () => {
  await fc.assert(
    fc.property(scenario, fc.nat(), fc.constantFrom(...interventions), (input, extra, action) => {
      const timeline = timelineFor(input);
      const initial = start(createEngine(timeline), 0);
      const now = plannedDurationMs(timeline) + (extra % 100000);
      const result = actions[action](initial.state, now);
      assert.equal(result.state.status, 'finished');
      assert.equal(result.state.endedEarly, false);
      assert.deepEqual([...initial.events, ...result.events], reference(timeline));
      assert.equal(workoutElapsedMs(result.state, now), plannedDurationMs(timeline));
    }),
    options,
  );
});

it('REQ-RUN-09 P5: da idle solo start ed end cambiano lo stato', () => {
  const timeline = timelineFor({
    msPerRep: 1200,
    countdownSec: 3,
    transitionSec: 3,
    blocks: [
      {
        rounds: 1,
        steps: [{ kind: 'time', exerciseId: 'squat', seconds: 5 }],
        restBetweenStepsSec: 0,
        restBetweenRoundsSec: 0,
      },
    ],
  });
  const idle = createEngine(timeline);
  for (const action of names.filter((name) => name !== 'end')) {
    const result = actions[action](idle, 5000);
    assert.equal(result.state, idle);
    assert.deepEqual(result.events, []);
  }
});
