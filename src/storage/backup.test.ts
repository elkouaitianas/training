import { RHYTHMS } from '../feedback/cues';
import 'fake-indexeddb/auto';
import * as fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  exportBackup,
  importBackup,
  parseBackup,
  type BackupFile,
} from './backup';
import {
  DEFAULT_SETTINGS,
  openDatabase,
  THEME_CHOICES,
  type HistoryEntry,
  type HomeWorkoutDb,
  type Settings,
} from './db';
import { createSettingsRepo } from './settingsRepo';
import * as storage from './index';

let counter = 0;
const opened: HomeWorkoutDb[] = [];
function open(): HomeWorkoutDb {
  counter += 1;
  const db = openDatabase(`backup-test-${counter}`);
  opened.push(db);
  return db;
}
afterEach(async () => {
  for (const db of opened.splice(0)) {
    db.close();
    await db.delete();
  }
});

const entry: HistoryEntry = {
  id: 1,
  workoutId: 'w1',
  workoutName: 'Mattina',
  startedAt: 1_000,
  durationMs: 120_000,
  completed: true,
  roundsCompleted: 3,
  exercisesCompleted: 12,
};
const valid: BackupFile = {
  format: BACKUP_FORMAT,
  version: BACKUP_VERSION,
  exportedAt: 5_000,
  settings: {
    level: 'avanzato',
    chosen: ['squat-con-salto', 'flessioni'],
    theme: 'dark',
    sound: false,
    voice: true,
    vibration: false,
    rhythm: 'off',
    tips: false,
    tipStarts: 3,
  },
  history: [entry, { ...entry, id: 7, startedAt: 2_000, completed: false }],
};

const ERR_JSON = 'Il file non è un JSON valido.';
const ERR_FORMAT = 'Il file non è un backup di Home Workout.';
const ERR_VERSION = 'La versione del backup non è supportata.';
const ERR_FIELDS = 'Il backup è danneggiato: campi mancanti, non previsti o non validi.';
const ERR_ID = 'Il backup è danneggiato: lo storico ha voci con lo stesso id.';
const ERR_WRITE = 'Importazione non riuscita. I dati esistenti non sono cambiati.';

/** Database con dati diversi da quelli del backup valido. */
async function seeded(): Promise<HomeWorkoutDb> {
  const db = open();
  await createSettingsRepo(db).update({
    theme: 'light',
    voice: false,
    level: 'intermedio',
    chosen: ['plank'],
  });
  await db.history.add({ ...entry, id: 99, workoutName: 'Sera' });
  return db;
}
async function snapshot(db: HomeWorkoutDb) {
  return { settings: await db.settings.toArray(), history: await db.history.toArray() };
}

const json = (value: unknown): string => JSON.stringify(value);
const top = (patch: object): string => json({ ...valid, ...patch });
const settings = (patch: object): string => top({ settings: { ...valid.settings, ...patch } });
const history = (patch: object): string => top({ history: [entry, { ...entry, id: 2, ...patch }] });
const without = (value: object, key: string): object =>
  Object.fromEntries(Object.entries(value).filter(([k]) => k !== key));
/** `1e999` è JSON valido e diventa Infinity: controlla il rifiuto dei numeri non finiti. */
const infinite = (text: string): string => text.replace('"__INF__"', '1e999');

const rejected: [string, string, string][] = [
  ['testo non JSON', '{', ERR_JSON],
  ['testo vuoto', '', ERR_JSON],
  ['null', 'null', ERR_FORMAT],
  ['numero', '3', ERR_FORMAT],
  ['array', '[]', ERR_FORMAT],
  ['format diverso', top({ format: 'altro' }), ERR_FORMAT],
  ['format mancante', json(without(valid, 'format')), ERR_FORMAT],
  ['version 2', top({ version: 2 }), ERR_VERSION],
  ['version testo', top({ version: '1' }), ERR_VERSION],
  ['version mancante', json(without(valid, 'version')), ERR_VERSION],
  ['campo in più in testa', top({ extra: 1 }), ERR_FIELDS],
  ...['exportedAt', 'settings', 'history'].map((k): [string, string, string] => [
    `${k} mancante`,
    json(without(valid, k)),
    ERR_FIELDS,
  ]),
  ['exportedAt testo', top({ exportedAt: '5' }), ERR_FIELDS],
  ['exportedAt negativo', top({ exportedAt: -1 }), ERR_FIELDS],
  ['exportedAt infinito', infinite(top({ exportedAt: '__INF__' })), ERR_FIELDS],
  ['settings null', top({ settings: null }), ERR_FIELDS],
  ['settings array', top({ settings: [] }), ERR_FIELDS],
  ['history oggetto', top({ history: {} }), ERR_FIELDS],
  ['voce null', top({ history: [null] }), ERR_FIELDS],
  ['voce testo', top({ history: ['x'] }), ERR_FIELDS],
  ['impostazione in più', settings({ extra: true }), ERR_FIELDS],
  ['livello non valido', settings({ level: 'esperto' }), ERR_FIELDS],
  ['scelte non valide', settings({ chosen: null }), ERR_FIELDS],
  ['scelta vuota', settings({ chosen: ['plank', ''] }), ERR_FIELDS],
  [
    'scelte della stessa scala',
    settings({ chosen: ['flessioni', 'plank', 'flessioni-sulle-ginocchia'] }),
    ERR_FIELDS,
  ],
  [
    'vecchio backup incompleto',
    top({ settings: { theme: 'dark', sound: true, voice: false } }),
    ERR_FIELDS,
  ],
  ['theme sconosciuto', settings({ theme: 'blu' }), ERR_FIELDS],
  ['rhythm sconosciuto', settings({ rhythm: 'tamburo' }), ERR_FIELDS],
  // Il ritmo può mancare: i backup precedenti a T-921 non lo hanno.
  ...Object.keys(DEFAULT_SETTINGS)
    .filter((k) => k !== 'rhythm')
    .map((k): [string, string, string] => [
      `impostazione ${k} mancante`,
      top({ settings: without(valid.settings, k) }),
      ERR_FIELDS,
    ]),
  ...['sound', 'voice', 'vibration', 'tips'].map((k): [string, string, string] => [
    `${k} non booleano`,
    settings({ [k]: 'true' }),
    ERR_FIELDS,
  ]),
  ...[-1, 1.5, '1', null].map((v): [string, string, string] => [
    `tipStarts = ${json(v)}`,
    settings({ tipStarts: v }),
    ERR_FIELDS,
  ]),
  ['campo in più in una voce', history({ extra: 1 }), ERR_FIELDS],
  [
    'campo rinominato in una voce',
    top({ history: [{ ...without(entry, 'completed'), done: true }] }),
    ERR_FIELDS,
  ],
  ...Object.keys(entry).map((k): [string, string, string] => [
    `voce senza ${k}`,
    top({ history: [without(entry, k)] }),
    ERR_FIELDS,
  ]),
  ...(
    [
      ['id', 0],
      ['id', -1],
      ['id', 1.5],
      ['id', '2'],
      ['workoutId', ''],
      ['workoutId', 5],
      ['workoutName', ''],
      ['workoutName', null],
      ['startedAt', -1],
      ['startedAt', null],
      ['durationMs', -1],
      ['durationMs', '5'],
      ['completed', 1],
      ['roundsCompleted', -1],
      ['roundsCompleted', 1.5],
      ['exercisesCompleted', -1],
      ['exercisesCompleted', 2.5],
    ] as const
  ).map(([k, v]): [string, string, string] => [
    `voce con ${k} = ${json(v)}`,
    history({ [k]: v }),
    ERR_FIELDS,
  ]),
  ...['startedAt', 'durationMs', 'roundsCompleted', 'exercisesCompleted'].map(
    (k): [string, string, string] => [
      `voce con ${k} infinito`,
      infinite(history({ [k]: '__INF__' })),
      ERR_FIELDS,
    ],
  ),
  ['id duplicati', history({ id: 1 }), ERR_ID],
];

describe('parseBackup', () => {
  it('REQ-DATA-02: accetta un backup valido e ne ritorna il contenuto', () => {
    expect(parseBackup(json(valid))).toEqual({ ok: true, backup: valid });
  });

  it('REQ-DATA-02: accetta storico vuoto, tutti i temi e i limiti 0', () => {
    for (const theme of THEME_CHOICES) {
      const backup = { ...valid, exportedAt: 0, settings: { ...valid.settings, theme } };
      expect(parseBackup(json({ ...backup, history: [] })).ok).toBe(true);
    }
    const zero = {
      ...entry,
      startedAt: 0,
      durationMs: 0,
      roundsCompleted: 0,
      exercisesCompleted: 0,
    };
    expect(parseBackup(top({ history: [zero] })).ok).toBe(true);
  });
});

describe('importBackup', () => {
  it('REQ-DATA-02 REQ-LEV-01 REQ-LEV-02: importa la versione 1 precedente con valori iniziali', async () => {
    const db = await seeded();
    const old = { theme: 'auto', sound: false, voice: true, vibration: false };
    const text = top({ version: 1, settings: old });
    const expected = {
      ...old,
      level: 'principiante',
      chosen: [],
      rhythm: 'last',
      tips: true,
      tipStarts: 0,
    };
    expect(parseBackup(text)).toEqual({ ok: true, backup: { ...valid, settings: expected } });
    expect(await importBackup(db, text)).toEqual({ ok: true, historyCount: 2 });
    expect(await createSettingsRepo(db).get()).toEqual(expected);
    expect(await db.history.toArray()).toEqual(valid.history);
  });

  it.each(rejected)('REQ-DATA-02: rifiuta %s e non cambia i dati', async (_, text, error) => {
    const db = await seeded();
    const before = await snapshot(db);
    expect(parseBackup(text)).toEqual({ ok: false, error });
    expect(await importBackup(db, text)).toEqual({ ok: false, error });
    expect(await snapshot(db)).toEqual(before);
  });

  it('REQ-DATA-02 REQ-AUD-06: un backup senza ritmo resta importabile e lascia Ultime tre', async () => {
    const db = await seeded();
    await createSettingsRepo(db).update({ rhythm: 'count' });
    const old = without(valid.settings, 'rhythm');
    expect(await importBackup(db, top({ settings: old }))).toMatchObject({ ok: true });
    expect(await createSettingsRepo(db).get()).toEqual({ ...old, rhythm: 'last' });
  });

  it.each(['wave', 'breath', 'beat'])(
    'REQ-DATA-02 REQ-AUD-06: un backup con il ritmo "%s" si importa come Ultime tre',
    async (rhythm) => {
      const db = await seeded();
      expect(await importBackup(db, settings({ rhythm }))).toMatchObject({ ok: true });
      expect((await createSettingsRepo(db).get()).rhythm).toBe('last');
      expect(await db.settings.get('rhythm')).toEqual({ key: 'rhythm', value: 'last' });
    },
  );

  it('REQ-DATA-02 REQ-TIP-03: un backup senza consigli resta importabile con i valori iniziali', async () => {
    const db = await seeded();
    await createSettingsRepo(db).update({ tips: false, tipStarts: 9 });
    const old = without(without(valid.settings, 'tips'), 'tipStarts');
    expect(await importBackup(db, top({ settings: old }))).toMatchObject({ ok: true });
    expect(await createSettingsRepo(db).get()).toEqual({ ...old, tips: true, tipStarts: 0 });
  });

  it('REQ-DATA-02: sostituisce tutti i dati, anche le righe non previste', async () => {
    const db = await seeded();
    await db.settings.put({ key: 'vecchia', value: 1 });
    expect(await importBackup(db, json(valid))).toEqual({ ok: true, historyCount: 2 });
    expect(await createSettingsRepo(db).get()).toEqual(valid.settings);
    expect(await db.settings.count()).toBe(9);
    expect(await db.history.toArray()).toEqual(valid.history);
  });

  it('REQ-DATA-02: dopo l’importazione una voce nuova ha un id libero', async () => {
    const db = open();
    await importBackup(db, json(valid));
    const fresh = without(entry, 'id');
    expect(await db.history.add(fresh as HistoryEntry)).toBe(8);
  });

  it('REQ-DATA-02: errore di scrittura a metà transazione → dati invariati', async () => {
    const db = await seeded();
    const before = await snapshot(db);
    let writes = 0;
    db.history.hook('creating', () => {
      writes += 1;
      if (writes === 2) throw new Error('disco pieno');
    });
    expect(await importBackup(db, json(valid))).toEqual({ ok: false, error: ERR_WRITE });
    expect(writes).toBe(2);
    expect(await snapshot(db)).toEqual(before);
  });
});

describe('exportBackup', () => {
  it('REQ-DATA-02: una scrittura concorrente non mescola impostazioni e storico', async () => {
    const db = await seeded();
    const exported = exportBackup(db, 1);
    const write = db.transaction('rw', db.settings, db.history, async () => {
      await db.settings.put({ key: 'theme', value: 'dark' });
      await db.history.add({ ...entry, id: 100 });
    });
    const [text] = await Promise.all([exported, write]);
    const backup = JSON.parse(text) as BackupFile;
    expect(backup.settings.theme).toBe('light');
    expect(backup.history.map((e) => e.id)).toEqual([99]);
  });

  it('REQ-DATA-02: database vuoto → default, storico vuoto, JSON con indentazione 2', async () => {
    const expected = {
      format: 'home-workout-backup',
      version: 1,
      exportedAt: 1234,
      settings: DEFAULT_SETTINGS,
      history: [],
    };
    expect(await storage.exportBackup(open(), 1234)).toBe(JSON.stringify(expected, null, 2));
  });

  it('REQ-DATA-02: andata e ritorno identica su impostazioni e storici casuali', async () => {
    const time = fc.double({ min: 0, max: 1e13, noNaN: true }).map((n) => n + 0);
    const settingsArb: fc.Arbitrary<Settings> = fc.record({
      level: fc.constantFrom('principiante', 'intermedio', 'avanzato'),
      chosen: fc.shuffledSubarray(['flessioni', 'squat', 'plank', 'id-futuro']),
      theme: fc.constantFrom(...THEME_CHOICES),
      sound: fc.boolean(),
      voice: fc.boolean(),
      vibration: fc.boolean(),
      rhythm: fc.constantFrom(...RHYTHMS),
      tips: fc.boolean(),
      tipStarts: fc.nat(),
    });
    const entryArb: fc.Arbitrary<HistoryEntry> = fc.record({
      id: fc.integer({ min: 1, max: 1_000_000 }),
      workoutId: fc.string({ minLength: 1 }),
      workoutName: fc.string({ minLength: 1, unit: 'grapheme' }),
      startedAt: time,
      durationMs: time,
      completed: fc.boolean(),
      roundsCompleted: fc.nat(),
      exercisesCompleted: fc.nat(),
    });
    await fc.assert(
      fc.asyncProperty(
        settingsArb,
        fc.uniqueArray(entryArb, { selector: (e) => e.id, maxLength: 8 }),
        async (values, entries) => {
          const source = open();
          await createSettingsRepo(source).update(values);
          await source.history.bulkAdd(entries);
          const target = open();
          const result = await importBackup(target, await exportBackup(source, 1));
          expect(result).toEqual({ ok: true, historyCount: entries.length });
          expect(await createSettingsRepo(target).get()).toEqual(values);
          expect(await target.history.toArray()).toEqual(await source.history.toArray());
        },
      ),
      { numRuns: 30 },
    );
  });
});
