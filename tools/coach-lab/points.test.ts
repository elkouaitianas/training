import { describe, expect, it } from 'vitest';
import { createAuto } from './auto';
import { createRecording, framesOf, pointsText, type Row } from './points';
import * as S from './sim';

/** Una serie di affondi: 3 s a piedi uniti, il passo, 6 ripetizioni; il via dopo 4 s. */
function record(extra = 0) {
  const up = S.lunge(0, 0.45);
  const steps: S.Step[] = [
    [S.STAND, 3 + extra],
    [up, 0.8],
    [up, 1],
    ...Array.from({ length: 6 }, (): S.Step[] => [
      [S.lunge(1, 0.45), 1.2],
      [up, 1.2],
      [up, 0.4],
    ]).flat(),
  ];
  const frames = S.noisy(S.play(S.STAND, steps, 20).map((p) => S.view(p, { yaw: 60 })));
  const recording = createRecording();
  const auto = createAuto('affondi');
  const via = (4 + extra) * 20;
  frames.forEach((f, i) => {
    const t = 1_000_000 + i * 50;
    const { counted } = auto.push(t, f, S.SIZE, i >= via);
    recording.push(t, f, i >= via, counted);
  });
  return { count: auto.count, rows: recording.rows() };
}

describe('punti della serie (T-927)', () => {
  it('LAB-134: il file riletto e ripassato nel conteggio dà lo stesso numero', () => {
    const { count, rows } = record();
    expect(count).toBe(6);
    const file = JSON.parse(pointsText({ size: S.SIZE, frames: rows })) as {
      version: number;
      size: typeof S.SIZE;
      frames: Row[];
    };
    expect(file.version).toBe(1);
    const auto = createAuto('affondi');
    for (const { t, points } of framesOf(file.frames)) auto.push(t, points, file.size, t >= 0);
    expect(auto.count).toBe(count);
    expect(file.frames.filter((r) => r[2]).length).toBe(count);
  });

  it('LAB-135: dal via in poi gli istanti partono da 0; prima restano solo 60 s', () => {
    const { rows } = record(90);
    expect(rows[0]![0]).toBeGreaterThanOrEqual(-60_100);
    expect(rows[0]![0]).toBeLessThan(-59_000);
    expect(rows.filter((r) => r[0] === 0)).toHaveLength(1);
    expect(rows[0]![1]).toHaveLength(99);
    // x e y con 4 decimali (meno di un pixel), la visibilità con 2.
    const recording = createRecording();
    recording.push(0, [{ x: 0.123_456, y: 0.654_321, v: 0.987 }], true, true);
    expect(recording.rows()).toEqual([[0, [0.1235, 0.6543, 0.99], 1]]);
  });

  it('LAB-136: un minuto sta sotto 3 MB, anche a 30 analisi al secondo', () => {
    const recording = createRecording();
    const frame = S.view(S.STAND);
    const noisy = frame.map((p) => ({ x: p.x + 0.000_012, y: p.y + 0.000_034, v: 0.987 }));
    for (let i = 0; i < 30 * 70; i++) recording.push(i * 33, noisy, i >= 300, false);
    expect(pointsText({ frames: recording.rows() }).length).toBeLessThan(3_000_000);
  });

  it('LAB-137: senza nessuno il fotogramma resta, senza punti', () => {
    const recording = createRecording();
    recording.push(5, null, true, false);
    expect(recording.rows()).toEqual([[0, null, 0]]);
    expect(framesOf(recording.rows())).toEqual([{ t: 0, points: null }]);
  });
});
