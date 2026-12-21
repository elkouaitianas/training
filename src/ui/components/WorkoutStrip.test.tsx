import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { compile } from '../../domain/compiler';
import type { Catalog, Exercise, Workout } from '../../domain/model';
import { WorkoutStrip } from './WorkoutStrip';

afterEach(cleanup);

const catalog: Catalog = { squat: { secondsPerRep: 2 } as Exercise };
const workout: Workout = {
  id: 'w',
  name: 'W',
  description: 'd',
  categories: ['core'],
  level: 'principiante',
  equipment: 'nessuna',
  countdownSec: 3,
  transitionSec: 5,
  blocks: [
    {
      rounds: 2,
      steps: [{ kind: 'reps', exerciseId: 'squat', reps: 10 }],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 30,
    },
  ],
};
const segments = compile(workout, catalog);

const rects = () =>
  [...document.querySelectorAll('rect')].map((r) => [
    r.getAttribute('data-kind'),
    r.getAttribute('x'),
    r.getAttribute('y'),
    r.getAttribute('width'),
    r.getAttribute('height'),
    r.style.fill,
  ]);
const viewBox = () => document.querySelector('svg')!.getAttribute('viewBox');

describe('WorkoutStrip', () => {
  it('REQ-UI-02 / REQ-HOME-04: un tratto per segmento, lungo quanto la durata, con il colore della fase', () => {
    render(<WorkoutStrip segments={segments} />);
    expect(rects()).toEqual([
      ['countdown', '0', '7', '3000', '5', 'var(--prep)'],
      ['exercise', '3000', '0', '20000', '12', 'var(--work)'],
      ['rest', '23000', '7', '25000', '5', 'var(--rest)'],
      ['transition', '48000', '7', '5000', '5', 'var(--prep)'],
      ['exercise', '53000', '0', '20000', '12', 'var(--work)'],
    ]);
    expect(viewBox()).toBe('0 0 73000 12');
    const svg = document.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('preserveAspectRatio', 'none');
    expect(svg.style.width).toBe('100%');
    expect(svg.style.height).toBe('12px');
  });

  it('REQ-UI-02: la scala comune confronta le durate e non taglia gli allenamenti più lunghi', () => {
    const { rerender } = render(<WorkoutStrip segments={segments} scaleMs={100_000} />);
    expect(viewBox()).toBe('0 0 100000 12');
    rerender(<WorkoutStrip segments={segments} scaleMs={50_000} />);
    expect(viewBox()).toBe('0 0 73000 12');
  });
});
