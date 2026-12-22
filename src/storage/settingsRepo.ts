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

/** Un valore è valido se ha il tipo e il valore ammessi per la sua chiave. */
function isValidValue(key: SettingKey, value: unknown): boolean {
  if (key === 'theme') return (THEME_CHOICES as readonly unknown[]).includes(value);
  return typeof value === 'boolean';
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
    const result: Record<string, unknown> = { ...DEFAULT_SETTINGS };
    for (const row of rows) {
      if (isKey(row.key) && isValidValue(row.key, row.value)) result[row.key] = row.value;
    }
    return result as unknown as Settings;
  }

  return {
    get: read,
    async update(patch) {
      const entries = Object.entries(patch);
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
