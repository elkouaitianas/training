import Dexie, { type EntityTable } from 'dexie';
import type { LevelChoice } from '../domain/levels';
import { DEFAULT_FEEDBACK_SETTINGS, type FeedbackSettings } from '../feedback/cues';

export type ThemeChoice = 'auto' | 'light' | 'dark';
export const THEME_CHOICES: readonly ThemeChoice[] = ['auto', 'light', 'dark'];

export interface Settings extends FeedbackSettings, LevelChoice {
  theme: ThemeChoice;
  /** Consigli all'inizio dell'allenamento (REQ-TIP-03). */
  tips: boolean;
  /** Allenamenti partiti con i consigli accesi (REQ-TIP-02). */
  tipStarts: number;
}

/** Tutto attivo, tema automatico (REQ-AUD-04, REQ-UI-01, REQ-TIP-03). */
export const DEFAULT_SETTINGS: Settings = Object.freeze({
  level: 'principiante',
  chosen: Object.freeze([]),
  theme: 'auto',
  tips: true,
  tipStarts: 0,
  ...DEFAULT_FEEDBACK_SETTINGS,
});

export interface SettingRow {
  key: string;
  value: unknown;
}

export interface HistoryEntry {
  id: number;
  workoutId: string;
  workoutName: string;
  /** Epoch in millisecondi. */
  startedAt: number;
  /** Durata reale (tempo attivo). */
  durationMs: number;
  completed: boolean;
  roundsCompleted: number;
  /** Per il riepilogo (REQ-RUN-15). */
  exercisesCompleted: number;
}
export type NewHistoryEntry = Omit<HistoryEntry, 'id'>;

export const DEFAULT_DB_NAME = 'home-workout';

export class HomeWorkoutDb extends Dexie {
  settings!: EntityTable<SettingRow, 'key'>;
  history!: EntityTable<HistoryEntry, 'id'>;

  constructor(name: string) {
    super(name);
    // Schema versione 1 (TECHNICAL_ARCHITECTURE §10).
    this.version(1).stores({
      settings: 'key',
      history: '++id, startedAt',
    });
  }
}

export function openDatabase(name: string = DEFAULT_DB_NAME): HomeWorkoutDb {
  return new HomeWorkoutDb(name);
}
