import type { Catalog, Step, Workout } from '../model';
import type { Segment } from './types';

type Target = { reps: number } | { seconds: number };

interface Position {
  round: number;
  roundsTotal: number;
  blockIndex: number;
  stepIndex: number;
  step: Step;
  /** Riposo R (s) tra il segmento esercizio precedente e questo; assente per il primo. */
  restBeforeSec?: number | undefined;
}

function* positions(workout: Workout): Generator<Position> {
  let pendingRest: number | undefined;
  for (const [blockIndex, block] of workout.blocks.entries()) {
    for (let r = 0; r < block.rounds; r++) {
      for (const [stepIndex, step] of block.steps.entries()) {
        yield {
          round: r + 1,
          roundsTotal: block.rounds,
          blockIndex,
          stepIndex,
          step,
          restBeforeSec: pendingRest,
        };
        const lastStep = stepIndex === block.steps.length - 1;
        // Dopo l'ultimo passo di un giro (anche dell'ultimo giro del blocco)
        // vale il riposo tra giri del blocco appena finito (REQ-RUN-07).
        pendingRest = lastStep ? block.restBetweenRoundsSec : block.restBetweenStepsSec;
      }
    }
  }
}

/**
 * Trasforma un workout già validato in una timeline piatta di segmenti.
 * Lancia `Error` se un esercizio manca dal catalogo (errore di programmazione).
 */
export function compile(workout: Workout, catalog: Catalog): Segment[] {
  const timeline: Segment[] = [];
  const transitionSec = workout.transitionSec;
  let first = true;

  for (const p of positions(workout)) {
    const exerciseId = p.step.exerciseId;
    const exercise = Object.hasOwn(catalog, exerciseId) ? catalog[exerciseId] : undefined;
    if (!exercise) {
      throw new Error(
        `compile: esercizio "${exerciseId}" non presente nel catalogo (workout "${workout.id}", blocco ${p.blockIndex + 1}, passo ${p.stepIndex + 1})`,
      );
    }
    let target: Target;
    let durationMs: number;
    // Ms per ripetizione arrotondati a intero, poi moltiplicati (nessun errore in virgola mobile sul prodotto).
    if (p.step.kind === 'reps') {
      target = { reps: p.step.reps };
      durationMs = p.step.reps * Math.round(exercise.secondsPerRep * 1000);
    } else {
      target = { seconds: p.step.seconds };
      durationMs = p.step.seconds * 1000;
    }
    const position = {
      round: p.round,
      roundsTotal: p.roundsTotal,
      blockIndex: p.blockIndex,
      stepIndex: p.stepIndex,
    };
    const lead = (kind: 'countdown' | 'transition' | 'rest', ms: number): Segment => ({
      kind,
      durationMs: ms,
      exerciseId,
      target: { ...target },
      ...position,
    });

    if (first) {
      first = false;
      if (workout.countdownSec > 0) timeline.push(lead('countdown', workout.countdownSec * 1000));
    } else {
      const restSec = p.restBeforeSec as number;
      if (restSec > transitionSec) {
        timeline.push(lead('rest', (restSec - transitionSec) * 1000));
      }
      timeline.push(lead('transition', transitionSec * 1000));
    }
    timeline.push({ kind: 'exercise', durationMs, exerciseId, target, ...position });
  }
  return timeline;
}
