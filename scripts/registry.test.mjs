import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  readRegistry,
  registry,
  data,
  page,
  publish,
  target,
  verifyIntegration,
} from './registry.mjs';
import { plan } from './plan.mjs';
import { transition } from './state.mjs';
import { sync, syncIssue } from './issues.mjs';

const tasks = plan(readFileSync(new URL('../docs/DEVELOPMENT_PLAN.md', import.meta.url), 'utf8'));
test('piano, prerequisiti successivi e intervalli', () => {
  assert.deepEqual(tasks.find((t) => t.id === 'T-202').deps, ['T-201', 'T-401']);
  assert.deepEqual(tasks.find((t) => t.id === 'T-405').deps, ['T-402', 'T-403', 'T-404']);
  assert.throws(() => plan('| T-001 | UI | A | B | T-001 |'));
});
test('due cloni leggono lo stesso stato. Solo il primo push può riuscire', () => {
  const orig = process.cwd(),
    dir = mkdtempSync(join(tmpdir(), 'agent-race-'));
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe' }).trim();
  try {
    process.chdir(dir);
    git('init', '--bare', 'remote.git');
    git('clone', 'remote.git', 'a');
    git('clone', 'remote.git', 'b');
    for (const d of ['a', 'b']) {
      process.chdir(join(dir, d));
      git('config', 'user.email', 'test@example.org');
      git('config', 'user.name', 'Test');
    }
    process.chdir(join(dir, 'a'));
    mkdirSync('docs/tracking', { recursive: true });
    writeFileSync(data, JSON.stringify([{ ...tasks[0], status: 'TODO', history: [] }]));
    git('add', data);
    git('commit', '-m', 'init');
    const initial = git('rev-parse', 'HEAD');
    git('push', 'origin', 'HEAD:refs/heads/' + registry, 'HEAD:refs/heads/' + target);
    const a = readRegistry();
    process.chdir(join(dir, 'b'));
    const b = readRegistry();
    transition(b.tasks, 'claim', 'T-001', { agent: 'B' });
    transition(a.tasks, 'claim', 'T-001', { agent: 'A' });
    process.chdir(join(dir, 'a'));
    const sha = publish(a, 'primo');
    assert.equal(git('status', '--porcelain'), '');
    assert.match(git('show', sha + ':' + page), /CLAIMED/);
    process.chdir(join(dir, 'b'));
    assert.throws(() => publish(b, 'secondo'), /non confermata/);
    assert.equal(readRegistry().tasks[0].owner, 'A');
    assert.equal(verifyIntegration({ commit: initial }), true);
    assert.throws(() => verifyIntegration({ commit: sha }));
    assert.equal(
      verifyIntegration({ commit: initial, pr: 3 }, () => ({ merged: false })),
      false,
    );
  } finally {
    process.chdir(orig);
    rmSync(dir, { recursive: true, force: true });
  }
});
test('nessuna Issue storica, creazione unica, recupero e chiusura senza perdere note', () => {
  let issue = null;
  const t = { ...tasks[0], status: 'DONE', history: [] };
  const api = (path, method, body) => {
    if (method === 'POST') {
      assert.equal(issue, null);
      issue = { ...body, state: 'open', number: 5 };
    }
    if (method === 'PATCH') Object.assign(issue, body);
    return path.startsWith('issues?') ? (issue ? [issue] : []) : issue;
  };
  assert.equal(syncIssue(t, api), null);
  t.history.push({ command: 'claim' });
  t.status = 'CLAIMED';
  assert.equal(syncIssue(t, api), 5);
  issue.body += '\nNota umana';
  assert.equal(syncIssue(t, api), 5);
  t.issue = 5;
  t.status = 'DONE';
  syncIssue(t, api);
  assert.equal(issue.state, 'closed');
  assert.ok(issue.body.endsWith('Nota umana'));
});

test('Una Issue danneggiata non ferma una consegna rapida già integrata', () => {
  let saved = false,
    created;
  const snapshot = {
    tasks: [
      { id: 'T-001', issue: 4 },
      { ...tasks[1], status: 'DONE', history: [{ command: 'claim' }] },
    ],
  };
  const api = (path, method, body) => {
    if (path === 'issues/4') return { number: 4, body: 'Rimosso' };
    if (method === 'POST') return (created = { ...body, number: 8, state: 'open' });
    if (method === 'PATCH') return Object.assign(created, body);
    return [];
  };
  assert.throws(
    () =>
      sync(snapshot, api, () => {
        saved = true;
      }),
    /T-001/,
  );
  assert.equal(saved, true);
  assert.equal(created.state, 'closed');
  assert.equal(snapshot.tasks[1].issue, 8);
});
