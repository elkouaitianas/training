// Si carica con `import()`: con il Coach spento non entra nel pacchetto iniziale.
import { CoachMirror } from './CoachMirror';
import { createCoachController } from './controller';
import type { CoachSession } from './types';
import './coach.css';

export const createCoachSession = (): CoachSession => ({
  ...createCoachController(),
  Mirror: CoachMirror,
});
