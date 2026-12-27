export type Level = 'principiante' | 'intermedio' | 'avanzato';
export type Category = 'full-body' | 'parte-alta' | 'parte-bassa' | 'core' | 'cardio' | 'mobilita';
export type Equipment = 'nessuna' | 'tappetino';
export type Vec2 = readonly [number, number];

/** Arto: estremità ancorata (ik) oppure angoli assoluti (fk). */
export type LimbSpec =
  | {
      readonly ik: Vec2;
      readonly bend: 1 | -1;
      /** Sollevamento del bersaglio a metà traiettoria. */
      readonly arc?: number;
      /** Spinta in avanti (+x, ≥ 0) del bersaglio a metà traiettoria. */
      readonly arcX?: number;
    }
  | { readonly fk: Vec2 };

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
  /**
   * Curvatura del dorso: scostamento del centro del tronco dalla retta bacino–spalle.
   * Positivo = a sinistra del verso bacino → spalle (in quadrupedia: schiena in alto).
   * Assente = 0, tronco diritto.
   */
  spine?: number;
}

/** `hold` in [0, 1). */
export interface CycleStep {
  pose: string;
  hold: number;
  /** Andatura del passo: solo accelerazione o solo frenata. Assente = entrambe. */
  ease?: 'in' | 'out';
  /** Tratto del passo (0..1) in cui un arto si muove. Assente = per tutto il passo. */
  moves?: Partial<Record<'armN' | 'armF' | 'legN' | 'legF', readonly [number, number]>>;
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
  /** I suoi esercizi restano quelli scritti: cambiano solo per scelta a mano (D-095). */
  keepsExercises?: true;
  countdownSec: number;
  transitionSec: number;
  blocks: Block[];
}

export type Catalog = Readonly<Record<string, Exercise>>;
