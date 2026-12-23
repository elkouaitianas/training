import { DEFAULT_SETTINGS, type HistoryEntry, type HomeWorkoutDb, type Settings } from './db';
import {
  createHistoryRepo,
  hasShape,
  isHistoryEntry,
  isObject,
  isTime,
  type Shape,
} from './historyRepo';
import { createSettingsRepo, currentRhythm, isSettings } from './settingsRepo';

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

const BACKUP_SHAPE: Shape<BackupFile> = {
  format: (value) => value === BACKUP_FORMAT,
  version: (value) => value === BACKUP_VERSION,
  exportedAt: isTime,
  settings: isSettings,
  history: (value) => Array.isArray(value) && value.every(isHistoryEntry),
};

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

export async function exportBackup(db: HomeWorkoutDb, now: number): Promise<string> {
  // Una sola transazione: impostazioni e storico sono dello stesso istante.
  const data = await db.transaction('r', db.settings, db.history, async () => ({
    settings: await createSettingsRepo(db).get(),
    history: await createHistoryRepo(db).list(),
  }));
  const backup: BackupFile = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now,
    ...data,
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
  // Solo i backup precedenti a M9b omettono entrambi i campi.
  const settings = data.settings;
  if (
    isObject(settings) &&
    !Object.hasOwn(settings, 'level') &&
    !Object.hasOwn(settings, 'chosen')
  ) {
    data.settings = { ...settings, level: DEFAULT_SETTINGS.level, chosen: [] };
  }
  // I backup precedenti ai consigli (T-924) non hanno né l'interruttore né il conto.
  if (
    isObject(data.settings) &&
    !Object.hasOwn(data.settings, 'tips') &&
    !Object.hasOwn(data.settings, 'tipStarts')
  ) {
    const { tips, tipStarts } = DEFAULT_SETTINGS;
    data.settings = { ...data.settings, tips, tipStarts };
  }
  // I backup precedenti al conto delle ripetizioni (T-921) non lo contengono.
  if (isObject(data.settings)) {
    const rhythm = Object.hasOwn(data.settings, 'rhythm')
      ? currentRhythm(data.settings.rhythm)
      : DEFAULT_SETTINGS.rhythm;
    data.settings = { ...data.settings, rhythm };
  }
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
