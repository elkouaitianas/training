import type { Workout } from '../../domain/model/types';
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

/** I 12 workout della v1, nell'ordine di docs/CONTENT_PLAN.md §3 (W1…W12). */
export const WORKOUTS: readonly Workout[] = [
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
