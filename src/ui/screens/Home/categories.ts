import type { Category } from '../../../domain/model';

/** Categoria, nome nei filtri e parole dopo "minuti per" (testi del prototipo). */
export const CATEGORIES: readonly [Category | 'all', string, string][] = [
  ['all', 'Tutti', 'allenarmi'],
  ['full-body', 'Full Body', 'tutto il corpo'],
  ['parte-alta', 'Parte alta', 'la parte alta'],
  ['parte-bassa', 'Parte bassa', 'la parte bassa'],
  ['core', 'Core', 'il core'],
  ['cardio', 'Cardio', 'il cardio'],
  ['mobilita', 'Mobilità', 'la mobilità'],
];
