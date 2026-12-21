import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openDatabase, type HomeWorkoutDb, type NewHistoryEntry } from './db';
import { createHistoryRepo } from './historyRepo';

let counter = 0;
const opened: HomeWorkoutDb[] = [];
function open(name: string): HomeWorkoutDb {
  const db = openDatabase(name);
  opened.push(db);
  return db;
}
function freshName(): string {
  counter += 1;
  return `history-test-${counter}`;
}
afterEach(async () => {
  vi.unstubAllGlobals();
  for (const db of opened.splice(0)) {
    db.close();
    await db.delete();
  }
});

const base: NewHistoryEntry = {
  workoutId: 'w1',
  workoutName: 'Mattina',
  startedAt: 1_000,
  durationMs: 0,
  completed: false,
  roundsCompleted: 0,
  exercisesCompleted: 0,
};
const result = { durationMs: 120_000, completed: true, roundsCompleted: 3, exercisesCompleted: 12 };

describe('historyRepo', () => {
  it('REQ-HIST-01: add ritorna un id e salva la voce all avvio (non completata, durata 0)', async () => {
    const repo = createHistoryRepo(open(freshName()));
    const id = await repo.add(base);
    expect(typeof id).toBe('number');
    expect(await repo.list()).toEqual([{ ...base, id }]);
  });

  it('REQ-HIST-01: gli id sono diversi per ogni voce', async () => {
    const repo = createHistoryRepo(open(freshName()));
    const a = await repo.add(base);
    const b = await repo.add({ ...base, startedAt: 2_000 });
    expect(a).not.toBe(b);
  });

  it('REQ-HIST-01 REQ-RUN-15: finish aggiorna durata, esito, giri ed esercizi e lascia il resto', async () => {
    const repo = createHistoryRepo(open(freshName()));
    const id = await repo.add(base);
    await repo.finish(id, result);
    expect(await repo.list()).toEqual([{ ...base, ...result, id }]);
  });

  it('REQ-HIST-01: finish con completed false registra un workout interrotto', async () => {
    const repo = createHistoryRepo(open(freshName()));
    const id = await repo.add(base);
    await repo.finish(id, { ...result, completed: false });
    const [entry] = await repo.list();
    expect(entry?.completed).toBe(false);
    expect(entry?.durationMs).toBe(120_000);
  });

  it('REQ-HIST-01: finish modifica solo la voce indicata', async () => {
    const repo = createHistoryRepo(open(freshName()));
    const a = await repo.add(base);
    const b = await repo.add({ ...base, startedAt: 2_000 });
    await repo.finish(b, result);
    const list = await repo.list();
    expect(list.find((e) => e.id === a)).toEqual({ ...base, id: a });
    expect(list.find((e) => e.id === b)?.completed).toBe(true);
  });

  it('REQ-HIST-01: finish su un id inesistente lancia un errore chiaro', async () => {
    const repo = createHistoryRepo(open(freshName()));
    await expect(repo.finish(999, result)).rejects.toThrow(/non trovata.*999/);
  });

  it('REQ-HIST-01: list ordina per startedAt decrescente (inserimento non ordinato)', async () => {
    const repo = createHistoryRepo(open(freshName()));
    await repo.add({ ...base, workoutId: 'b', startedAt: 2_000 });
    await repo.add({ ...base, workoutId: 'c', startedAt: 3_000 });
    await repo.add({ ...base, workoutId: 'a', startedAt: 1_000 });
    expect((await repo.list()).map((e) => e.workoutId)).toEqual(['c', 'b', 'a']);
  });

  it('REQ-HIST-01: list su database vuoto ritorna una lista vuota', async () => {
    expect(await createHistoryRepo(open(freshName())).list()).toEqual([]);
  });

  it('REQ-HIST-01 REQ-DATA-01: i dati restano con una nuova istanza dello stesso database', async () => {
    const name = freshName();
    const first = open(name);
    const repo1 = createHistoryRepo(first);
    const id = await repo1.add(base);
    await repo1.finish(id, result);
    await repo1.add({ ...base, workoutId: 'w2', startedAt: 5_000 });
    first.close();
    const list = await createHistoryRepo(open(name)).list();
    expect(list).toHaveLength(2);
    expect(list[0]?.workoutId).toBe('w2');
    expect(list[1]).toEqual({ ...base, ...result, id });
  });

  it.each([
    ['workoutId', ''],
    ['workoutId', 5],
    ['workoutId', undefined],
    ['workoutName', ''],
    ['workoutName', null],
    ['startedAt', -1],
    ['startedAt', Number.NaN],
    ['startedAt', Number.POSITIVE_INFINITY],
    ['startedAt', '1000'],
    ['durationMs', -1],
    ['durationMs', Number.NaN],
    ['durationMs', Number.POSITIVE_INFINITY],
    ['durationMs', '5'],
    ['completed', 'yes'],
    ['completed', 1],
    ['roundsCompleted', -1],
    ['roundsCompleted', 1.5],
    ['roundsCompleted', Number.NaN],
    ['exercisesCompleted', -1],
    ['exercisesCompleted', 2.5],
    ['exercisesCompleted', Number.POSITIVE_INFINITY],
  ])('REQ-HIST-01: add rifiuta %s = %j', async (key, value) => {
    const db = open(freshName());
    const repo = createHistoryRepo(db);
    await expect(repo.add({ ...base, [key]: value } as NewHistoryEntry)).rejects.toThrow(
      new RegExp(`"${key}"`),
    );
    expect(await db.history.count()).toBe(0);
  });

  it('REQ-HIST-01: add accetta il limite 0 e durate non intere', async () => {
    const repo = createHistoryRepo(open(freshName()));
    const id = await repo.add({ ...base, startedAt: 0, durationMs: 1234.5 });
    expect((await repo.list())[0]).toMatchObject({ id, startedAt: 0, durationMs: 1234.5 });
  });

  it('REQ-HIST-01: add salva tutti i campi ricevuti (voce già completa, startedAt frazionario)', async () => {
    const repo = createHistoryRepo(open(freshName()));
    const full = { ...base, ...result, startedAt: 1500.5 };
    const id = await repo.add(full);
    expect(await repo.list()).toEqual([{ ...full, id }]);
  });

  it('REQ-HIST-01: add salva solo i campi noti (campi extra ignorati)', async () => {
    const db = open(freshName());
    const repo = createHistoryRepo(db);
    await repo.add({ ...base, extra: 'x' } as NewHistoryEntry);
    expect(await db.history.toArray()).toEqual([{ ...base, id: 1 }]);
  });

  it.each([
    ['durationMs', -1],
    ['durationMs', Number.NaN],
    ['completed', 'si'],
    ['roundsCompleted', 1.2],
    ['roundsCompleted', -1],
    ['exercisesCompleted', 0.5],
    ['exercisesCompleted', -3],
  ])('REQ-HIST-01: finish rifiuta %s = %j e non modifica la voce', async (key, value) => {
    const repo = createHistoryRepo(open(freshName()));
    const id = await repo.add(base);
    await expect(repo.finish(id, { ...result, [key]: value })).rejects.toThrow(
      new RegExp(`"${key}"`),
    );
    expect(await repo.list()).toEqual([{ ...base, id }]);
  });

  it('REQ-HIST-01: finish accetta 0 per tutti i numeri', async () => {
    const repo = createHistoryRepo(open(freshName()));
    const id = await repo.add({ ...base, durationMs: 5 });
    await repo.finish(id, {
      durationMs: 0,
      completed: false,
      roundsCompleted: 0,
      exercisesCompleted: 0,
    });
    expect((await repo.list())[0]?.durationMs).toBe(0);
  });

  it('REQ-DATA-01: nessuna richiesta di rete durante le operazioni', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const repo = createHistoryRepo(open(freshName()));
    const id = await repo.add(base);
    await repo.finish(id, result);
    await repo.list();
    await repo.finish(999, result).catch(() => {});
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
