export type Level = 'principiante' | 'intermedio' | 'avanzato';
export type Category = 'full-body' | 'parte-alta' | 'parte-bassa' | 'core' | 'cardio' | 'mobilita';
export type Equipment = 'nessuna' | 'tappetino';
export type Vec2 = readonly [number, number];

/** Arto: estremità ancorata (ik) oppure angoli assoluti (fk). */
export type LimbSpec =
  { readonly ik: Vec2; readonly bend: 1 | -1; readonly arc?: number } | { readonly fk: Vec2 };

export interface Pose {
  label: string;
  hip: Vec2;
  torso: number;
  head: number;
  armN: LimbSpec;
  armF: LimbSpec;
  legN: LimbSpec;
  legF: LimbSpec;
  footN: number;
  footF: number;
}

/** `hold` in [0, 1). */
export interface CycleStep {
  pose: string;
  hold: number;
}

export interface AnimationClip {
  poses: Readonly<Record<string, Pose>>;
  cycle: readonly CycleStep[];
  repsPerCycle: 1 | 2;
  mat: boolean;
  focus: readonly string[];
}

export interface Exercise {
  id: string;
  name: string;
  spokenName: string;
  description: string;
  muscles: string[];
  instructions: string[];
  commonErrors: string[];
  level: Level;
  equipment: Equipment;
  secondsPerRep: number;
  /** L'unica misura sensata; se manca vanno bene entrambe. */
  measure?: 'reps' | 'time';
  easierId?: string;
  harderId?: string;
  animation: AnimationClip;
}

export type Step =
  | { kind: 'reps'; exerciseId: string; reps: number }
  | { kind: 'time'; exerciseId: string; seconds: number };

export interface Block {
  rounds: number;
  steps: Step[];
  restBetweenStepsSec: number;
  restBetweenRoundsSec: number;
}

export interface Workout {
  id: string;
  name: string;
  description: string;
  categories: Category[];
  level: Level;
  equipment: Equipment;
  countdownSec: number;
  transitionSec: number;
  blocks: Block[];
}

export type Catalog = Readonly<Record<string, Exercise>>;
