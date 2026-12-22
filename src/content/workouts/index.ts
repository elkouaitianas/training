import type { Level, Workout } from '../../domain/model/types';
import { corpoInteroRapido } from './corpo-intero-rapido';
import { corpoInteroCompleto } from './corpo-intero-completo';
import { bracciaESpalleBase } from './braccia-e-spalle-base';
import { parteAltaForza } from './parte-alta-forza';
import { gambeBase } from './gambe-base';
import { gambeDiFuoco } from './gambe-di-fuoco';
import { coreBreve } from './core-breve';
import { coreAvanzato } from './core-avanzato';
import { cardioBase } from './cardio-base';
import { cardioHiit } from './cardio-hiit';
import { risveglioMobilita } from './risveglio-mobilita';
import { allungamentoCompleto } from './allungamento-completo';

/** Nell'ordine di docs/T-912-PROPOSTA.md (W1…W12). */
const ALL = [
  corpoInteroRapido,
  corpoInteroCompleto,
  bracciaESpalleBase,
  parteAltaForza,
  gambeBase,
  gambeDiFuoco,
  coreBreve,
  coreAvanzato,
  cardioBase,
  cardioHiit,
  risveglioMobilita,
  allungamentoCompleto,
];

/** I 12 workout di un livello, sempre nello stesso ordine. */
export const workoutsAt = (level: Level): readonly Workout[] => ALL.map((v) => v[level]);

/** L'elenco usato dall'app: le versioni del livello iniziale (REQ-LEV-01). */
export const WORKOUTS: readonly Workout[] = workoutsAt('principiante');
