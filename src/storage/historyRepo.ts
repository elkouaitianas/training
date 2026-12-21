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

function requireText(name: string, value: unknown): void {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Valore non valido per "${name}": serve un testo non vuoto.`);
  }
}

function requireNumber(name: string, value: unknown, integer: boolean): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new Error(
      `Valore non valido per "${name}": serve un numero finito maggiore o uguale a 0.`,
    );
  }
  if (integer && !Number.isInteger(value)) {
    throw new Error(`Valore non valido per "${name}": serve un numero intero.`);
  }
}

function requireBoolean(name: string, value: unknown): void {
  if (typeof value !== 'boolean') {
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
