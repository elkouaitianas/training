/* Ciò che serve sia a "Prima della partenza" sia all'allenamento. */
import { compile, type Segment } from '../../../domain/compiler';
import type { Catalog, Exercise, Workout } from '../../../domain/model/types';

/** `compile` e `validateWorkout` vogliono un catalogo: basta quello degli esercizi del workout. */
export function catalogOf(workout: Workout, exerciseOf: (id: string) => Exercise): Catalog {
  const ids = workout.blocks.flatMap((block) => block.steps.map((step) => step.exerciseId));
  return Object.fromEntries(ids.map((id) => [id, exerciseOf(id)]));
}

export function timelineOf(workout: Workout, exerciseOf: (id: string) => Exercise): Segment[] {
  return compile(workout, catalogOf(workout, exerciseOf));
}

/** "Riduci animazioni" del sistema. */
export const prefersReducedMotion = (): boolean =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
