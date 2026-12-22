import type { HistoryEntry, HomeWorkoutDb, NewHistoryEntry } from './db';

export type HistoryResult = Pick<
  HistoryEntry,
  'durationMs' | 'completed' | 'roundsCompleted' | 'exercisesCompleted'
>;

export interface HistoryRepo {
  add(entry: NewHistoryEntry): Promise<number>;
  finish(id: number, result: HistoryResult): Promise<void>;
  list(): Promise<HistoryEntry[]>;
}

type Check = (value: unknown) => boolean;
/** Un controllo per ogni campo: il compilatore segnala un campo dimenticato. */
export type Shape<T> = Record<keyof T, Check>;

export const isText: Check = (value) => typeof value === 'string' && value.length > 0;
export const isBoolean: Check = (value) => typeof value === 'boolean';
export const isTime: Check = (value) => Number.isFinite(value) && (value as number) >= 0;
export const isCount: Check = (value) => Number.isInteger(value) && isTime(value);

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Vero se l'oggetto ha tutti e soli i campi previsti, tutti validi.
 * Ogni controllo rifiuta `undefined`: un campo mancante è quindi respinto.
 */
export function hasShape<T>(value: unknown, shape: Shape<T>): boolean {
  if (!isObject(value)) return false;
  const checks = Object.entries<Check>(shape);
  return (
    Object.keys(value).length === checks.length && checks.every(([key, check]) => check(value[key]))
  );
}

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

/** Vero se il valore è una voce completa dello storico, `id` incluso. */
export function isHistoryEntry(value: unknown): value is HistoryEntry {
  return hasShape(value, ENTRY_SHAPE);
}

function requireText(name: string, value: unknown): void {
  if (!isText(value)) {
    throw new Error(`Valore non valido per "${name}": serve un testo non vuoto.`);
  }
}

function requireNumber(name: string, value: unknown, integer: boolean): void {
  if (!isTime(value)) {
    throw new Error(
      `Valore non valido per "${name}": serve un numero finito maggiore o uguale a 0.`,
    );
  }
  if (integer && !isCount(value)) {
    throw new Error(`Valore non valido per "${name}": serve un numero intero.`);
  }
}

function requireBoolean(name: string, value: unknown): void {
  if (!isBoolean(value)) {
    throw new Error(`Valore non valido per "${name}": serve vero o falso.`);
  }
}

function validateResult(result: HistoryResult): void {
  requireNumber('durationMs', result.durationMs, false);
  requireBoolean('completed', result.completed);
  requireNumber('roundsCompleted', result.roundsCompleted, true);
  requireNumber('exercisesCompleted', result.exercisesCompleted, true);
}

export function createHistoryRepo(db: HomeWorkoutDb): HistoryRepo {
  return {
    async add(entry) {
      requireText('workoutId', entry.workoutId);
      requireText('workoutName', entry.workoutName);
      requireNumber('startedAt', entry.startedAt, false);
      validateResult(entry);
      return db.history.add({
        workoutId: entry.workoutId,
        workoutName: entry.workoutName,
        startedAt: entry.startedAt,
        durationMs: entry.durationMs,
        completed: entry.completed,
        roundsCompleted: entry.roundsCompleted,
        exercisesCompleted: entry.exercisesCompleted,
      } as HistoryEntry);
    },
    async finish(id, result) {
      validateResult(result);
      const changed = await db.history.update(id, {
        durationMs: result.durationMs,
        completed: result.completed,
        roundsCompleted: result.roundsCompleted,
        exercisesCompleted: result.exercisesCompleted,
      });
      if (changed === 0) throw new Error(`Voce di storico non trovata: id ${id}.`);
    },
    async list() {
      return db.history.orderBy('startedAt').reverse().toArray();
    },
  };
}
