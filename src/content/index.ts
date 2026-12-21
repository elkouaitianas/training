import type { Catalog } from '../domain/model/types';
import { EXERCISES } from './exercises';
import { WORKOUTS } from './workouts';

const exercises: Catalog = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

/** Il catalogo completo dell'app (esercizi per id, workout W1…W12). */
export const CATALOG = { exercises, workouts: WORKOUTS };
