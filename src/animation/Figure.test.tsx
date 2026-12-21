import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { AnimationClip, Pose } from '../domain/model/types';
import { frameView } from './bounds';
import { Figure } from './Figure';
import { poseAt, skeleton } from './pose';
import { RIG } from './rig';

const up: Pose = {
  label: 'su',
  hip: [0, 86],
  torso: 90,
  head: 90,
  armN: { fk: [-80, -70] },
  armF: { fk: [-100, -90] },
  legN: { ik: [4, 4], bend: 1 },
  legF: { ik: [-6, 4], bend: 1 },
  footN: 0,
  footF: 5,
};
const down: Pose = {
  ...up,
  label: 'giù',
  hip: [-22, 46],
  torso: 55,
  head: 70,
  armN: { fk: [0, 10] },
  armF: { fk: [-10, 0] },
};
const clip: AnimationClip = {
  poses: { up, down },
  cycle: [
    { pose: 'up', hold: 0.1 },
    { pose: 'down', hold: 0.1 },
  ],
  repsPerCycle: 1,
  mat: true,
  focus: [],
};

const fmt = (pts: (readonly [number, number])[]) =>
  pts.map(([x, y]) => `${x.toFixed(1)},${(-y).toFixed(1)}`).join(' ');

/** Disegno atteso, calcolato con skeleton(poseAt(...)) di T-201. */
function expected(phase: number) {
  const { pose } = poseAt(clip, phase);
  const s = skeleton(pose);
  const rad = (pose.head * Math.PI) / 180;
  const neck = [
    s.shoulder[0] + RIG.neck * Math.cos(rad),
    s.shoulder[1] + RIG.neck * Math.sin(rad),
  ] as const;
  return {
    far: [
      [fmt([s.shoulder, s.elbowF, s.wristF]), '9'],
      [fmt([s.hip, s.kneeF, s.ankleF, s.toeF]), '10'],
    ],
    near: [
      [fmt([s.hip, s.shoulder]), '13'],
      [fmt([s.shoulder, neck]), '7'],
      [fmt([s.hip, s.kneeN, s.ankleN, s.toeN]), '10'],
      [fmt([s.shoulder, s.elbowN, s.wristN]), '9'],
    ],
    head: [s.headC[0].toFixed(1), (-s.headC[1]).toFixed(1), String(RIG.headR)],
  };
}

function drawn(c: HTMLElement) {
  const lines = (sel: string) =>
    [...c.querySelectorAll(`${sel} polyline`)].map((p) => [
      p.getAttribute('points'),
      p.getAttribute('stroke-width'),
    ]);
  const head = c.querySelector('circle')!;
  return {
    far: lines('.figure-far'),
    near: lines('.figure-near'),
    head: [head.getAttribute('cx'), head.getAttribute('cy'), head.getAttribute('r')],
  };
}

describe('Figure', () => {
  it.each([0, 0.3, 0.5, 0.8])('REQ-ANI-02 a fase %f disegna lo scheletro di poseAt', (phase) => {
    const { container } = render(<Figure clip={clip} phase={phase} title="Squat" />);
    expect(drawn(container)).toEqual(expected(phase));
  });

  it('REQ-ANI-02 usa il viewBox di frameView', () => {
    render(<Figure clip={clip} phase={0} title="Squat" />);
    const v = frameView(clip);
    const svg = screen.getByRole('img', { name: 'Squat' });
    expect(svg).toHaveAttribute('viewBox', `${v.x} ${v.y} ${v.width} ${v.height}`);
  });

  it('REQ-ANI-02 attenua gli arti lontani e usa solo token del tema', () => {
    const { container } = render(<Figure clip={clip} phase={0} title="Squat" />);
    expect(container.querySelector('.figure-far')).toHaveAttribute('stroke', 'var(--soft)');
    expect(container.querySelector('.figure-near')).toHaveAttribute('stroke', 'var(--ink)');
    expect(container.querySelector('circle')).toHaveAttribute('fill', 'var(--ink)');
    const group = container.querySelector('.figure-far')!.parentElement!;
    expect(group).toHaveAttribute('fill', 'none');
    expect(group).toHaveAttribute('stroke-linecap', 'round');
    expect(group).toHaveAttribute('filter', `url(#${container.querySelector('filter')!.id})`);
    expect(container.innerHTML).not.toMatch(/#[0-9a-f]{3,8}["';]|rgb|hsl/i);
  });

  it('REQ-ANI-02 due figure nella stessa pagina hanno filtri con id diversi', () => {
    const { container } = render(
      <>
        <Figure clip={clip} phase={0} title="Squat" />
        <Figure clip={clip} phase={0} title="Squat" />
      </>,
    );
    const ids = [...container.querySelectorAll('filter')].map((f) => f.id);
    expect(new Set(ids).size).toBe(2);
  });

  it('REQ-ANI-02 mostra il tappetino solo se clip.mat', () => {
    const { container, rerender } = render(<Figure clip={clip} phase={0} title="Squat" />);
    const mat = container.querySelector('.figure-mat')!;
    const v = frameView(clip);
    expect(mat).toHaveAttribute('fill', 'var(--band)');
    expect(mat).toHaveAttribute('x', String(v.x));
    expect(mat).toHaveAttribute('width', String(v.width));
    expect(mat).toHaveAttribute('y', '-1');
    rerender(<Figure clip={{ ...clip, mat: false }} phase={0} title="Squat" />);
    expect(container.querySelector('.figure-mat')).toBeNull();
  });

  it('REQ-ANI-02 aggiorna l’inquadratura quando cambia il clip', () => {
    const { rerender } = render(<Figure clip={clip} phase={0} title="Squat" />);
    const other = { ...clip, poses: { up: { ...up, hip: [60, 86] as const }, down } };
    rerender(<Figure clip={other} phase={0} title="Squat" />);
    const v = frameView(other);
    expect(screen.getByRole('img')).toHaveAttribute(
      'viewBox',
      `${v.x} ${v.y} ${v.width} ${v.height}`,
    );
  });

  it('REQ-NFR-05 con riduci animazioni resta sulla prima posa', () => {
    const { container, rerender } = render(
      <Figure clip={clip} phase={0.5} reducedMotion title="Squat" />,
    );
    const first = container.innerHTML;
    expect(drawn(container)).toEqual(expected(0));
    for (const phase of [0, 0.3, 0.8]) {
      rerender(<Figure clip={clip} phase={phase} reducedMotion title="Squat" />);
      expect(container.innerHTML).toBe(first);
    }
  });

  it('REQ-ANI-03 300 render con fase crescente: media < 4 ms', () => {
    const { container, rerender } = render(<Figure clip={clip} phase={0} title="Squat" />);
    const start = performance.now();
    for (let i = 1; i <= 300; i++) {
      rerender(<Figure clip={clip} phase={i / 300} title="Squat" />);
    }
    const mean = (performance.now() - start) / 300;
    expect(drawn(container)).toEqual(expected(1));
    expect(mean).toBeLessThan(4);
  });
});
