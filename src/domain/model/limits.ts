/** Valori predefiniti (REQ-WK-04). */
export const DEFAULTS = {
  countdownSec: 10,
  transitionSec: 5,
  restBetweenStepsSec: 0,
  restBetweenRoundsSec: 30,
} as const;

/** Limiti inclusi (REQ-WK-04). Tutti interi, salvo `secondsPerRep`. */
export const LIMITS = {
  countdownSec: { min: 0, max: 10 },
  transitionSec: { min: 3, max: 15 },
  restBetweenStepsSec: { min: 0, max: 300 },
  restBetweenRoundsSec: { min: 0, max: 600 },
  rounds: { min: 1, max: 20 },
  reps: { min: 1, max: 200 },
  seconds: { min: 5, max: 600 },
  secondsPerRep: { min: 0.5, max: 10 },
} as const;
