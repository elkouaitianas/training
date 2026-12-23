import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, openDatabase, type HomeWorkoutDb } from './db';
import { createSettingsRepo } from './settingsRepo';

let counter = 0;
const opened: HomeWorkoutDb[] = [];
function open(name: string): HomeWorkoutDb {
  const db = openDatabase(name);
  opened.push(db);
  return db;
}
function freshName(): string {
  counter += 1;
  return `settings-test-${counter}`;
}
afterEach(async () => {
  vi.unstubAllGlobals();
  for (const db of opened.splice(0)) {
    db.close();
    await db.delete();
  }
});

describe('settingsRepo', () => {
  it('REQ-AUD-04 REQ-UI-01: database vuoto → default (tutto attivo, tema auto)', async () => {
    const repo = createSettingsRepo(open(freshName()));
    expect(await repo.get()).toEqual({
      level: 'principiante',
      chosen: [],
      theme: 'auto',
      sound: true,
      voice: true,
      vibration: true,
      rhythm: 'last',
      tips: true,
      tipStarts: 0,
    });
  });

  it('REQ-SET-01: update ritorna le impostazioni complete e le salva', async () => {
    const repo = createSettingsRepo(open(freshName()));
    const result = await repo.update({ sound: false });
    expect(result).toEqual({ ...DEFAULT_SETTINGS, sound: false });
    expect(await repo.get()).toEqual(result);
  });

  it('REQ-SET-01: update salva più chiavi insieme, senza toccare le altre', async () => {
    const repo = createSettingsRepo(open(freshName()));
    await repo.update({ voice: false });
    const result = await repo.update({ theme: 'dark', vibration: false });
    expect(result).toEqual({
      level: 'principiante',
      chosen: [],
      theme: 'dark',
      sound: true,
      voice: false,
      vibration: false,
      rhythm: 'last',
      tips: true,
      tipStarts: 0,
    });
  });

  it('REQ-SET-01: update con patch vuoto ritorna le impostazioni correnti', async () => {
    const repo = createSettingsRepo(open(freshName()));
    await repo.update({ theme: 'light' });
    expect(await repo.update({})).toEqual({ ...DEFAULT_SETTINGS, theme: 'light' });
  });

  it('REQ-SET-01: update salva anche il ritorno ai valori di default', async () => {
    const repo = createSettingsRepo(open(freshName()));
    await repo.update({ theme: 'dark', sound: false });
    expect(await repo.update({ theme: 'auto', sound: true })).toEqual(DEFAULT_SETTINGS);
  });

  it('REQ-UI-01: accetta tutti e tre i temi', async () => {
    const repo = createSettingsRepo(open(freshName()));
    for (const theme of ['auto', 'light', 'dark'] as const) {
      expect((await repo.update({ theme })).theme).toBe(theme);
    }
  });

  it('REQ-SET-01 REQ-AUD-04: i valori restano con una nuova istanza dello stesso database', async () => {
    const name = freshName();
    const first = open(name);
    await createSettingsRepo(first).update({
      theme: 'light',
      sound: false,
      voice: false,
      vibration: false,
      rhythm: 'last',
      tips: true,
      tipStarts: 0,
    });
    first.close();
    const second = open(name);
    expect(await createSettingsRepo(second).get()).toEqual({
      level: 'principiante',
      chosen: [],
      theme: 'light',
      sound: false,
      voice: false,
      vibration: false,
      rhythm: 'last',
      tips: true,
      tipStarts: 0,
    });
  });

  it('REQ-SET-01: update rifiuta una chiave sconosciuta e non salva nulla', async () => {
    const db = open(freshName());
    const repo = createSettingsRepo(db);
    await expect(
      repo.update({ sound: false, volume: 3 } as unknown as Partial<typeof DEFAULT_SETTINGS>),
    ).rejects.toThrow(/sconosciuta.*volume/);
    expect(await repo.get()).toEqual(DEFAULT_SETTINGS);
    expect(await db.settings.count()).toBe(0);
  });

  it('REQ-SET-01: update rifiuta chiavi ereditate dal prototipo', async () => {
    const repo = createSettingsRepo(open(freshName()));
    await expect(
      repo.update(JSON.parse('{"__proto__x": true}') as Partial<typeof DEFAULT_SETTINGS>),
    ).rejects.toThrow(/sconosciuta/);
    await expect(
      repo.update({ toString: true } as unknown as Partial<typeof DEFAULT_SETTINGS>),
    ).rejects.toThrow(/sconosciuta/);
  });

  it.each([
    ['theme', 'rosso'],
    ['theme', 1],
    ['theme', null],
    ['theme', true],
    ['sound', 'yes'],
    ['sound', 1],
    ['sound', null],
    ['voice', 0],
    ['vibration', 'dark'],
    ['tips', 'true'],
    ['tipStarts', -1],
    ['tipStarts', 1.5],
    ['tipStarts', '2'],
    ['rhythm', 'tamburo'],
    ['rhythm', true],
    ['rhythm', 'wave'],
    ['rhythm', 'breath'],
    ['rhythm', 'beat'],
  ])('REQ-SET-01: update rifiuta %s = %j e non salva nulla', async (key, value) => {
    const db = open(freshName());
    const repo = createSettingsRepo(db);
    await expect(
      repo.update({ [key]: value } as unknown as Partial<typeof DEFAULT_SETTINGS>),
    ).rejects.toThrow(new RegExp(`non valido.*"${key}"`));
    expect(await db.settings.count()).toBe(0);
  });

  it.each([
    ['last', 'last'],
    ['count', 'count'],
    ['off', 'off'],
    ['wave', 'last'],
    ['breath', 'last'],
    ['beat', 'last'],
    ['tamburo', 'last'],
  ])('REQ-AUD-06 REQ-SET-01: il ritmo salvato "%s" si legge "%s"', async (stored, read) => {
    const db = open(freshName());
    await db.settings.put({ key: 'rhythm', value: stored });
    expect((await createSettingsRepo(db).get()).rhythm).toBe(read);
  });

  it('REQ-TIP-02 REQ-DATA-02: il conto degli allenamenti si salva e si rilegge', async () => {
    const repo = createSettingsRepo(open(freshName()));
    expect((await repo.update({ tips: false, tipStarts: 12 })).tipStarts).toBe(12);
    expect(await repo.get()).toMatchObject({ tips: false, tipStarts: 12 });
  });

  it('REQ-SET-01: un patch con un valore non valido non salva neppure i valori validi', async () => {
    const db = open(freshName());
    const repo = createSettingsRepo(db);
    await expect(
      repo.update({ sound: false, theme: 'rosso' } as unknown as Partial<typeof DEFAULT_SETTINGS>),
    ).rejects.toThrow(/theme/);
    expect(await repo.get()).toEqual(DEFAULT_SETTINGS);
  });

  it('REQ-SET-01: get ignora righe con valori non validi o chiavi sconosciute, senza errori', async () => {
    const db = open(freshName());
    await db.settings.bulkPut([
      { key: 'theme', value: 'rosso' },
      { key: 'sound', value: 'no' },
      { key: 'voice', value: false },
      { key: 'vibration', value: undefined },
      { key: 'volume', value: 9 },
      { key: 'toString', value: true },
    ]);
    expect(await createSettingsRepo(db).get()).toEqual({
      level: 'principiante',
      chosen: [],
      theme: 'auto',
      sound: true,
      voice: false,
      vibration: true,
      rhythm: 'last',
      tips: true,
      tipStarts: 0,
    });
  });

  it('REQ-SET-01: get ignora un tema salvato non valido ma tiene le altre righe valide', async () => {
    const db = open(freshName());
    await db.settings.bulkPut([
      { key: 'theme', value: 'dark' },
      { key: 'sound', value: 'x' },
    ]);
    expect(await createSettingsRepo(db).get()).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark' });
  });

  it('REQ-LEV-01 REQ-LEV-02 REQ-SET-01 REQ-DATA-01: riapertura, cambio di livello e azzeramento delle sole scelte', async () => {
    const name = freshName();
    const db = open(name);
    await db.settings.bulkPut([
      { key: 'voice', value: false },
      { key: 'theme', value: 'dark' },
    ]);
    const repo = createSettingsRepo(db);
    const previous = { ...DEFAULT_SETTINGS, voice: false, theme: 'dark' };
    expect(await repo.get()).toEqual(previous);
    const chosen = ['squat', 'flessioni', 'id-futuro', 'id-storico'];
    const saved = repo.update({ level: 'intermedio', chosen });
    const expected = { ...previous, level: 'intermedio', chosen: [...chosen] };
    chosen.push('squat-con-salto');
    expect(await saved).toEqual(expected);
    db.close();
    const next = createSettingsRepo(open(name));
    expect(await next.get()).toEqual(expected);
    await next.update({ level: 'avanzato' });
    await next.update({ sound: false });
    expect(await next.get()).toEqual({ ...expected, level: 'avanzato', sound: false });
    await next.update({ chosen: [] });
    expect(await next.get()).toEqual({ ...previous, level: 'avanzato', sound: false });
  });

  it('REQ-LEV-02: ogni lettura ha scelte indipendenti dai valori iniziali', async () => {
    const repo = createSettingsRepo(open(freshName()));
    const first = await repo.get();
    expect(first.chosen).not.toBe(DEFAULT_SETTINGS.chosen);
    (first.chosen as string[]).push('plank');
    expect((await repo.get()).chosen).toEqual([]);
    expect(Object.isFrozen(DEFAULT_SETTINGS.chosen)).toBe(true);
    expect(Object.isFrozen(DEFAULT_SETTINGS)).toBe(true);
  });

  it.each([
    { level: 'facile' },
    { level: true },
    { level: null },
    { chosen: 'plank' },
    { chosen: true },
    { chosen: [null] },
    { chosen: [''] },
    { chosen: [' squat'] },
    { chosen: ['plank', 3] },
    { chosen: Array<string>(2) },
    { chosen: ['x', 'x'] },
    { chosen: ['squat-con-salto', 'squat'] },
  ])('REQ-LEV-01 REQ-LEV-02: rifiuta %j senza scritture parziali', async (patch) => {
    const db = open(freshName());
    const repo = createSettingsRepo(db);
    const saved = await repo.update({ level: 'avanzato', chosen: ['plank'] });
    await expect(
      repo.update({ sound: false, ...patch } as Partial<typeof DEFAULT_SETTINGS>),
    ).rejects.toThrow(/non valido/);
    expect(await repo.get()).toEqual(saved);
    expect(await db.settings.count()).toBe(2);
  });

  it('REQ-LEV-01 REQ-LEV-02: ignora righe locali corrotte mantenendo le altre preferenze', async () => {
    const db = open(freshName());
    await db.settings.bulkPut([
      { key: 'level', value: 'x' },
      { key: 'chosen', value: [null] },
      { key: 'sound', value: false },
    ]);
    expect(await createSettingsRepo(db).get()).toEqual({ ...DEFAULT_SETTINGS, sound: false });
  });

  it('REQ-DATA-01: nessuna richiesta di rete durante le operazioni', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const repo = createSettingsRepo(open(freshName()));
    await repo.get();
    await repo.update({ theme: 'dark', level: 'avanzato', chosen: ['squat'] });
    await repo
      .update({ sound: 'x' } as unknown as Partial<typeof DEFAULT_SETTINGS>)
      .catch(() => {});
    await repo.get();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
