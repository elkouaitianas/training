// @vitest-environment node
import assert from 'node:assert/strict';
import type { Segment } from '../compiler';
import { createEngine, start, tick, pause, resume, workoutElapsedMs, remainingMs } from './index';

it('REQ-RUN-10: 30 min, 50 pause, scarto 0 ms', () => {
  // Due blocchi da 15 giri di un minuto. Ogni giro ha 3 s di preparazione e 57 s di lavoro.
  const timeline: Segment[] = [];
  for (let i = 0; i < 30; i++) {
    const position = {
      round: (i % 15) + 1,
      roundsTotal: 15,
      blockIndex: Math.floor(i / 15),
      stepIndex: 0,
      exerciseId: 'squat',
      target: { seconds: 57 },
    };
    timeline.push(
      { ...position, kind: i === 0 ? 'countdown' : 'transition', durationMs: 3000 },
      { ...position, kind: 'exercise', durationMs: 57000 },
    );
  }
  let seed = 104;
  function random(max: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % max;
  }
  const total = 30 * 60000;
  let state = start(createEngine(timeline), 0).state;
  let active = 0;
  let paused = 0;
  function advanceTo(limit: number) {
    // Conserva la frazione di ms nel calendario dei frame. Arrotonda solo gli istanti.
    let frameUs = active * 1000;
    while (active < limit) {
      frameUs += 16670 + random(6001) - 3000;
      active = Math.min(limit, Math.round(frameUs / 1000));
      const now = active + paused;
      const result = tick(state, now);
      state = result.state;
      assert.equal(workoutElapsedMs(state, now), active);
      assert.equal(state.status, active === total ? 'finished' : 'running');
      if (active === total)
        assert.deepEqual(result.events, [{ type: 'FINISHED', completed: true }]);
    }
  }
  // Una pausa per finestra da 36 s. Gli istanti sono distinti e interni al workout.
  for (let i = 0; i < 50; i++) {
    advanceTo(i * 36000 + 1 + random(35999));
    const now = active + paused;
    const remaining = remainingMs(state, now);
    state = pause(state, now).state;
    assert.equal(state.status, 'paused');
    paused += 1 + random(120000);
    state = resume(state, active + paused).state;
    assert.equal(state.status, 'running');
    assert.equal(remainingMs(state, active + paused), remaining);
    assert.equal(workoutElapsedMs(state, active + paused), active);
  }
  advanceTo(total - 1);
  advanceTo(total);
  assert.equal(workoutElapsedMs(state, total + paused), 1800000);
});
