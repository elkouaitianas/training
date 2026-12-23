import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_FEEDBACK_SETTINGS } from '../feedback/cues';
import { DEFAULT_SETTINGS, openDatabase, type HomeWorkoutDb } from './db';

let counter = 0;
const opened: HomeWorkoutDb[] = [];
function freshName(): string {
  counter += 1;
  return `db-test-${counter}`;
}
afterEach(async () => {
  for (const db of opened.splice(0)) {
    db.close();
    await db.delete();
  }
});

describe('db', () => {
  it('REQ-AUD-04 REQ-UI-01: DEFAULT_SETTINGS = tutto attivo, tema automatico', () => {
    expect(DEFAULT_SETTINGS).toEqual({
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
    expect(DEFAULT_SETTINGS).toEqual({
      level: 'principiante',
      chosen: [],
      theme: 'auto',
      tips: true,
      tipStarts: 0,
      ...DEFAULT_FEEDBACK_SETTINGS,
    });
  });

  it('REQ-DATA-01: lo schema v1 ha le tabelle settings (key) e history (++id, startedAt)', async () => {
    const db = openDatabase(freshName());
    opened.push(db);
    await db.open();
    expect(db.verno).toBe(1);
    expect(db.settings.schema.primKey.name).toBe('key');
    expect(db.history.schema.primKey.name).toBe('id');
    expect(db.history.schema.primKey.auto).toBe(true);
    expect(db.history.schema.idxByName['startedAt']).toBeDefined();
    expect(db.history.schema.indexes).toHaveLength(1);
    expect(db.settings.schema.indexes).toHaveLength(0);
  });

  it('REQ-DATA-01: il nome di default del database è "home-workout"', async () => {
    const db = openDatabase();
    opened.push(db);
    expect(db.name).toBe('home-workout');
  });
});
