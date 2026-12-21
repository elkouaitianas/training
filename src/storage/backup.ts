import { THEME_CHOICES, type HistoryEntry, type HomeWorkoutDb, type Settings } from './db';
import { createHistoryRepo } from './historyRepo';
import { createSettingsRepo } from './settingsRepo';

export const BACKUP_FORMAT = 'home-workout-backup';
export const BACKUP_VERSION = 1;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  /** Epoch in millisecondi. */
  exportedAt: number;
  settings: Settings;
  history: HistoryEntry[];
}

export type ImportResult = { ok: true; historyCount: number } | { ok: false; error: string };

type ParseResult = { ok: true; backup: BackupFile } | { ok: false; error: string };

type Check = (value: unknown) => boolean;
/** Un controllo per ogni campo: il compilatore segnala un campo dimenticato. */
type Shape<T> = Record<keyof T, Check>;

const isText: Check = (value) => typeof value === 'string' && value.length > 0;
const isBoolean: Check = (value) => typeof value === 'boolean';
const isTime: Check = (value) => Number.isFinite(value) && (value as number) >= 0;
const isCount: Check = (value) => Number.isInteger(value) && isTime(value);

const SETTINGS_SHAPE: Shape<Settings> = {
  theme: (value) => (THEME_CHOICES as readonly unknown[]).includes(value),
  sound: isBoolean,
  voice: isBoolean,
  vibration: isBoolean,
};

const ENTRY_SHAPE: Shape<HistoryEntry> = {
  id: (value) => isCount(value) && (value as number) > 0,
  workoutId: isText,
  workoutName: isText,
  startedAt: isTime,
  durationMs: isTime,
  completed: isBoolean,
  roundsCompleted: isCount,
  exercisesCompleted: isCount,
};

const BACKUP_SHAPE: Shape<BackupFile> = {
  format: (value) => value === BACKUP_FORMAT,
  version: (value) => value === BACKUP_VERSION,
  exportedAt: isTime,
  settings: (value) => hasShape(value, SETTINGS_SHAPE),
  history: (value) => Array.isArray(value) && value.every((e) => hasShape(e, ENTRY_SHAPE)),
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Vero se l'oggetto ha tutti e soli i campi previsti, tutti validi.
 * Ogni controllo rifiuta `undefined`: un campo mancante è quindi respinto.
 */
function hasShape<T>(value: unknown, shape: Shape<T>): boolean {
  if (!isObject(value)) return false;
  const checks = Object.entries<Check>(shape);
  return (
    Object.keys(value).length === checks.length && checks.every(([key, check]) => check(value[key]))
  );
}

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

export async function exportBackup(db: HomeWorkoutDb, now: number): Promise<string> {
  const backup: BackupFile = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now,
    settings: await createSettingsRepo(db).get(),
    history: await createHistoryRepo(db).list(),
  };
  return JSON.stringify(backup, null, 2);
}

export function parseBackup(json: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return fail('Il file non è un JSON valido.');
  }
  if (!isObject(data) || data.format !== BACKUP_FORMAT) {
    return fail('Il file non è un backup di Home Workout.');
  }
  if (data.version !== BACKUP_VERSION) return fail('La versione del backup non è supportata.');
  if (!hasShape(data, BACKUP_SHAPE)) {
    return fail('Il backup è danneggiato: campi mancanti, non previsti o non validi.');
  }
  const backup = data as unknown as BackupFile;
  if (new Set(backup.history.map((entry) => entry.id)).size !== backup.history.length) {
    return fail('Il backup è danneggiato: lo storico ha voci con lo stesso id.');
  }
  return { ok: true, backup };
}

/** Sostituisce tutti i dati. In caso di errore, i dati esistenti non cambiano. */
export async function importBackup(db: HomeWorkoutDb, json: string): Promise<ImportResult> {
  const parsed = parseBackup(json);
  if (!parsed.ok) return parsed;
  const { settings, history } = parsed.backup;
  try {
    await db.transaction('rw', db.settings, db.history, async () => {
      await db.settings.clear();
      await db.history.clear();
      await db.settings.bulkAdd(Object.entries(settings).map(([key, value]) => ({ key, value })));
      await db.history.bulkAdd(history);
    });
  } catch {
    return fail('Importazione non riuscita. I dati esistenti non sono cambiati.');
  }
  return { ok: true, historyCount: history.length };
}
