import { CATALOG } from '../content';
import { scaleOf } from '../domain/levels';
import { LEVELS } from '../domain/model';
import { RHYTHMS } from '../feedback/cues';
import { DEFAULT_SETTINGS, THEME_CHOICES, type HomeWorkoutDb, type Settings } from './db';

export interface SettingsRepo {
  get(): Promise<Settings>;
  update(patch: Partial<Settings>): Promise<Settings>;
}

type SettingKey = keyof Settings;
const KEYS = Object.keys(DEFAULT_SETTINGS) as SettingKey[];

function isKey(key: string): key is SettingKey {
  return (KEYS as string[]).includes(key);
}

function isChosen(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  const scales = new Set<string>();
  for (const id of value as unknown[]) {
    if (typeof id !== 'string' || !id || id.trim() !== id) return false;
    // Conserva gli id di altre versioni del catalogo. Il dominio li ignora.
    const first = scaleOf(id, CATALOG.exercises)[0] ?? id;
    if (scales.has(first)) return false;
    scales.add(first);
  }
  return true;
}

/** Un valore è valido se ha il tipo e il valore ammessi per la sua chiave. */
function isValidValue(key: SettingKey, value: unknown): boolean {
  if (key === 'level') return (LEVELS as readonly unknown[]).includes(value);
  if (key === 'chosen') return isChosen(value);
  if (key === 'theme') return (THEME_CHOICES as readonly unknown[]).includes(value);
  if (key === 'rhythm') return (RHYTHMS as readonly unknown[]).includes(value);
  if (key === 'tipStarts') return Number.isSafeInteger(value) && (value as number) >= 0;
  return typeof value === 'boolean';
}

/** I suoni del ritmo non esistono più (D-081): chi ne usava uno passa a "Ultime tre". */
export function currentRhythm(value: unknown): unknown {
  return ['wave', 'breath', 'beat'].includes(value as string) ? 'last' : value;
}

/** Vero se il valore contiene tutte e sole le impostazioni, tutte valide. */
export function isSettings(value: unknown): value is Settings {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    Object.keys(record).length === KEYS.length &&
    KEYS.every((key) => isValidValue(key, record[key]))
  );
}

export function createSettingsRepo(db: HomeWorkoutDb): SettingsRepo {
  async function read(): Promise<Settings> {
    const rows = await db.settings.toArray();
    const result: Record<string, unknown> = { ...DEFAULT_SETTINGS, chosen: [] };
    for (const row of rows) {
      const value = row.key === 'rhythm' ? currentRhythm(row.value) : row.value;
      if (isKey(row.key) && isValidValue(row.key, value)) result[row.key] = value;
    }
    return result as unknown as Settings;
  }

  return {
    get: read,
    async update(patch) {
      // Copia le scelte prima di attendere la transazione.
      const entries = Object.entries(patch).map(
        ([key, value]) => [key, Array.isArray(value) ? [...value] : value] as const,
      );
      for (const [key, value] of entries) {
        if (!isKey(key)) throw new Error(`Impostazione sconosciuta: "${key}".`);
        if (!isValidValue(key, value)) {
          throw new Error(`Valore non valido per l'impostazione "${key}".`);
        }
      }
      await db.transaction('rw', db.settings, async () => {
        await db.settings.bulkPut(entries.map(([key, value]) => ({ key, value })));
      });
      return read();
    },
  };
}
