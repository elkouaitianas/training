// I punti del corpo di una serie, per salvarli in un file e rifare il conteggio. Solo numeri.
import type { Frame } from './pose';

/** Secondi tenuti prima del via: bastano per il riferimento in piedi. */
const BEFORE_MS = 10_000;

/** Istante dal via in ms, 33 punti di seguito (x, y, visibilità) e 1 se lì è scattato il conto. */
export type Row = [t: number, points: number[] | null, counted: 0 | 1];

/** Il testo del file: la versione del formato e poi quello che gli si dà. */
export const pointsText = (data: object): string => JSON.stringify({ version: 1, ...data });

const round = (value: number, digits: number) => Number(value.toFixed(digits));

export function createRecording() {
  const rows: { t: number; points: Frame; serie: boolean; counted: boolean }[] = [];
  return {
    push(t: number, points: Frame, serie: boolean, counted: boolean): void {
      rows.push({ t, points, serie, counted });
      while (!serie && t - rows[0]!.t > BEFORE_MS) rows.shift();
    },
    /** Il via è il primo fotogramma della serie: prima, gli istanti sono negativi. */
    rows(): Row[] {
      const start = rows.find((r) => r.serie)?.t ?? 0;
      return rows.map((r) => [
        Math.round(r.t - start),
        r.points && r.points.flatMap((p) => [round(p.x, 4), round(p.y, 4), round(p.v, 2)]),
        r.counted ? 1 : 0,
      ]);
    },
  };
}

/** I fotogrammi letti dal file, come li vuole il conteggio. */
export const framesOf = (rows: readonly Row[]): { t: number; points: Frame }[] =>
  rows.map(([t, flat]) => ({
    t,
    points:
      flat &&
      Array.from({ length: flat.length / 3 }, (_, i) => ({
        x: flat[3 * i]!,
        y: flat[3 * i + 1]!,
        v: flat[3 * i + 2]!,
      })),
  }));
