// Si carica con `import()`: non va riesportato da `src/platform`.
import { createCoachStore } from './store';

export { CoachError, createCoachStore } from './store';
export type { CoachData, CoachErrorKind, CoachState, CoachStore, Progress } from './store';
export { COACH_FILES } from './files';

/** Uno solo per pagina: lo stato "in scaricamento" è condiviso. */
export const coachStore = createCoachStore();
