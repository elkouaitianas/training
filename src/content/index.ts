import type { Catalog, Workout } from '../domain/model/types';
import { adaptWorkout, type LevelChoice } from '../domain/levels';
import { EXERCISES } from './exercises';
import { WORKOUTS, workoutsAt } from './workouts';

const exercises: Catalog = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

/** Il catalogo completo dell'app (esercizi per id, workout W1…W12). */
export const CATALOG = { exercises, workouts: WORKOUTS };

export { workoutsAt };

/**
 * Gli allenamenti dell'utente: la versione del suo livello, con le sue scelte (REQ-LEV-01,
 * REQ-LEV-02). Home, elenco, dettagli e "Ho X minuti" partono da qui.
 */
export const personalWorkouts = (
  choice: LevelChoice,
  catalog: Catalog,
  at: typeof workoutsAt = workoutsAt,
): Workout[] => at(choice.level).map((workout) => adaptWorkout(workout, choice, catalog));

/** `workout` con giri e riposi di `timing`: quelli adattati ai minuti restano (D-076). */
export const withTiming = (workout: Workout, timing: Workout): Workout => ({
  ...workout,
  blocks: workout.blocks.map((block, i) => {
    const { rounds, restBetweenRoundsSec, restBetweenStepsSec } = timing.blocks[i]!;
    return { ...block, rounds, restBetweenRoundsSec, restBetweenStepsSec };
  }),
});
export { FUNNY_TIPS, tipFor, USEFUL_TIPS, type Tip, type TipArt } from './tips';
