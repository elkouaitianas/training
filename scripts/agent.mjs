import { parseArgs } from 'node:util';
import { transition, available, stale } from './state.mjs';
import { readRegistry, publish, verifyIntegration, gh, repo, target } from './registry.mjs';
import { board } from './board.mjs';

function main() {
  const strings = ['agent', 'branch', 'reason', 'commit', 'pr', 'checkpoint', 'review', 'approval'];
  const {
    positionals: [cmd, id, ...extra],
    values: o,
  } = parseArgs({
    allowPositionals: true,
    options: {
      ...Object.fromEntries(strings.map((k) => [k, { type: 'string' }])),
      pm: { type: 'boolean' },
      json: { type: 'boolean' },
    },
  });
  if (!cmd || cmd === 'help')
    return console.log(
      'list | status [ID] | board | claim/start/heartbeat/pause/block/resume/release/reassign/review/approve/reject/rework/pr/done ID --agent SESSIONE. Leggi docs/AGENT_COORDINATION.md.',
    );
  if (extra.length) throw Error('Troppi argomenti');
  const snapshot = readRegistry();
  const { tasks } = snapshot;
  const item = tasks.find((t) => t.id === id);
  if (id && !item) throw Error('Task sconosciuto');
  if (cmd === 'board') return console.log(board(tasks, new Date().toISOString()));
  if (cmd === 'status' || cmd === 'list') {
    const rows = (item ? [item] : tasks)
      .filter((t) => cmd !== 'list' || available(tasks, t))
      .map((t) => ({
        ...t,
        stale: stale(t),
        waiting: t.deps.filter((d) => tasks.find((x) => x.id === d)?.status !== 'DONE'),
      }));
    if (o.json || item)
      return console.log(JSON.stringify(item ? (rows[0] ?? null) : rows, null, 2));
    for (const t of rows)
      console.log(
        t.id,
        t.status,
        t.stale ? 'STALE' : '',
        t.role,
        t.owner ?? '-',
        t.waiting.join(','),
        t.title,
      );
    return;
  }
  if (!item) throw Error('Specifica il task');
  if (cmd === 'done') o.verified = verifyIntegration(item);
  transition(tasks, cmd, id, o);
  if (cmd === 'pr') {
    const p = gh('pulls/' + item.pr);
    if (
      p.state !== 'open' ||
      p.base.ref !== target ||
      p.head.repo?.full_name !== repo ||
      p.head.ref !== item.branch ||
      p.head.sha !== item.commit
    )
      throw Error('PR o commit non corrispondente');
  }
  const sha = publish(snapshot, id + ' ' + cmd + ' · ' + o.agent);
  console.log(id, item.status, item.owner, sha);
}
try {
  main();
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
