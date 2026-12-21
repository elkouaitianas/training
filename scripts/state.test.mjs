import test from 'node:test';
import assert from 'node:assert/strict';
import { available, stale, transition } from './state.mjs';

const commit = 'a'.repeat(40);
const branch = 'claude/task';
const review = 'docs/reviews/T-101-r1.md';
const reason = 'Aggiungi test';
const dev = { agent: 'claude-01' };
const reviewer = { agent: 'codex-02', commit, review };
const pm = { agent: 'pm-01', pm: true, verified: true };
const approval = 'Conferma utente nella issue #6';
const initial = '2026-12-21T12:00:00Z';

function task(id = 'T-101', deps = []) {
  return { id, status: 'TODO', deps, history: [], rounds: 0 };
}

function scenario(id) {
  const t = task(id);
  const run = (cmd, extra = {}, now = initial) =>
    transition([t], cmd, t.id, { ...dev, ...extra }, now);
  const fail = (...args) => {
    const before = JSON.stringify(t);
    assert.throws(() => run(...args));
    assert.equal(JSON.stringify(t), before);
  };
  return { t, run, fail };
}

test('Dipendenze mancanti o non integrate impediscono la prenotazione', () => {
  const dep = task('T-001');
  const t = task('T-101', [dep.id]);
  assert.equal(available([t], t), false);
  for (const status of ['TODO', 'APPROVED', 'PR_OPEN']) {
    dep.status = status;
    assert.throws(() => transition([dep, t], 'claim', t.id, dev));
  }
  dep.status = 'DONE';
  assert.equal(available([dep, t], t), true);
  assert.throws(() => transition([dep, t], 'claim', 'T-404', dev));
});

test('Il proprietario sospende, riprende o libera il task. Gli altri non lo sovrascrivono', () => {
  const { t, run, fail } = scenario();
  fail('claim', { agent: '' });
  fail('claim', { branch: '../altro' });
  run('claim');
  fail('claim', reviewer);
  fail('start');
  fail('start', { agent: 'altro', branch });
  run('block', { reason });
  run('resume');
  assert.equal(t.status, 'CLAIMED');
  run('start', { branch });
  run('pause', { reason, commit, checkpoint: 'Test pronti' });
  fail('resume', reviewer);
  run('resume');
  assert.equal(t.status, 'IN_PROGRESS');
  fail('release', reviewer);
  run('release', { reason });
  assert.equal(t.owner, null);
  assert.equal(t.commit, commit);
  run('claim', { agent: 'altro' });
  assert.equal(t.owner, 'altro');
  assert.equal(t.history[0].agent, dev.agent);
  assert.equal(t.history.find((e) => e.command === 'pause').checkpoint, 'Test pronti');
});

test('L’inattività non libera il task. La riassegnazione richiede motivo, PM, prova e branch', () => {
  const { t, run, fail } = scenario();
  const handoff = { agent: 'codex-03', pm: true, reason, approval, branch: 'codex/task' };
  run('claim', { branch });
  run('start');
  run('heartbeat', { commit, checkpoint: 'Metà sviluppo' }, '2026-12-21T12:15:00Z');
  const now = '2026-12-21T13:15:00Z';
  assert.equal(stale(t, '2026-12-21T13:14:59Z'), false);
  assert.equal(stale(t, now), true);
  fail('claim', handoff, now);
  fail('reassign', handoff, '2026-12-21T13:14:59Z');
  for (const key of ['pm', 'reason', 'approval', 'branch'])
    fail('reassign', { ...handoff, [key]: undefined }, now);
  run('reassign', handoff, now);
  assert.equal(t.checkpoint, 'Metà sviluppo');
  assert.equal(t.commit, commit);
  assert.equal(t.history.at(-1).approval, approval);
  fail('start');
  run('start', { agent: handoff.agent });
  run('review', { agent: handoff.agent, commit });
  fail('approve', { ...dev, commit, review });
});

test('Solo il revisore indipendente approva lo SHA esatto. FAIL riapre il lavoro', () => {
  const { t, run, fail } = scenario();
  run('claim', { branch });
  run('start');
  fail('done', pm);
  fail('review', { commit: 'abcdef0' });
  run('review', { commit });
  fail('heartbeat', { commit: 'b'.repeat(40) });
  fail('approve', { ...reviewer, agent: 'CLAUDE-01' });
  fail('approve', { ...reviewer, commit: 'b'.repeat(40) });
  fail('approve', { ...reviewer, review: '' });
  fail('reject', reviewer);
  run('reject', { ...reviewer, reason });
  assert.equal(t.status, 'IN_PROGRESS');
  assert.equal(t.rounds, 1);
  fail('approve', reviewer);
  run('review', { commit });
  run('approve', reviewer);
  assert.equal(t.completedBy, dev.agent);
  assert.equal(t.rounds, 2);
  assert.equal(t.reviewer, reviewer.agent);
  fail('pr', { pr: true });
  fail('pr', { pr: 3, commit: 'b'.repeat(40) });
  fail('heartbeat', { commit: 'b'.repeat(40) });
  fail('pr', { agent: 'altro', pr: '3' });
  run('pr', { ...pm, pr: '3' });
  assert.equal(t.pr, 3);
  fail('rework', { agent: 'altro', reason });
  run('rework', { reason });
  assert.equal(t.pr, null);
  assert.equal(t.completedBy, null);
  assert.equal(t.review, null);
  assert.equal(t.reviewer, null);
  assert.equal(t.history.find((e) => e.command === 'approve').review, review);
  fail('done', pm);
  const update = 'b'.repeat(40);
  run('review', { commit: update });
  fail('approve', reviewer);
  run('approve', { ...reviewer, commit: update });
  run('pr', { pr: 3 });
  fail('done', { ...pm, verified: false });
  fail('done', { ...pm, pm: false });
  fail('done', { ...pm, commit });
  run('done', pm);
  assert.equal(t.completedBy, dev.agent);
  assert.equal(t.integratedBy, pm.agent);
  assert.equal(t.status, 'DONE');
  fail('rework', { reason });
  fail('claim');
});

test('I task con verifica utente richiedono un riferimento di approvazione', () => {
  for (const id of ['T-501', 'T-701', 'T-704', 'T-803']) {
    const { t, run, fail } = scenario(id);
    run('claim', { branch });
    run('start');
    run('review', { commit });
    run('approve', reviewer);
    fail('done', pm);
    run('done', { ...pm, approval });
    assert.equal(t.history.at(-1).approval, approval);
  }
});
