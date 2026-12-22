import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BreathCircle } from './BreathCircle';

const disc = (c: HTMLElement) => c.querySelector('.breath-disc')!;
const word = (c: HTMLElement) => c.querySelector('text')!.textContent;

describe('BreathCircle', () => {
  it.each([
    [0, 'Inspira', '16.20'],
    [2000, 'Inspira', '26.10'],
    [4000, 'Espira', '36.00'],
    [6000, 'Espira', '26.10'],
  ])('REQ-RUN-07 a %i ms mostra "%s" e raggio %s', (t, expected, radius) => {
    const { container } = render(<BreathCircle elapsedMs={t} />);
    expect(word(container)).toBe(expected);
    expect(disc(container)).toHaveAttribute('r', radius);
  });

  it('REQ-NFR-05 con riduci animazioni il cerchio è fermo e la parola resta', () => {
    const { container, rerender } = render(<BreathCircle elapsedMs={0} reducedMotion />);
    const first = disc(container).outerHTML;
    expect(disc(container)).toHaveAttribute('r', '26.10');
    for (const t of [1000, 4000, 7000]) {
      rerender(<BreathCircle elapsedMs={t} reducedMotion />);
      expect(disc(container).outerHTML).toBe(first);
      expect(word(container)).toBe(t < 4000 ? 'Inspira' : 'Espira');
    }
  });

  it('REQ-RUN-07 la parola sta fuori dal viewBox: la sua dimensione non segue il disegno', () => {
    const { container } = render(<BreathCircle elapsedMs={0} />);
    const label = container.querySelector('text')!;
    expect(label.closest('svg')).not.toHaveAttribute('viewBox');
    expect(disc(container).closest('svg')).toHaveAttribute('viewBox', '0 0 100 100');
  });

  it('REQ-ANI-02 usa solo token del tema e il filtro a gesso con id unico', () => {
    const { container } = render(
      <>
        <BreathCircle elapsedMs={0} />
        <BreathCircle elapsedMs={0} />
      </>,
    );
    const ids = [...container.querySelectorAll('filter')].map((f) => f.id);
    expect(new Set(ids).size).toBe(2);
    const discs = container.querySelectorAll('.breath-disc');
    expect(discs[1]).toHaveAttribute('filter', `url(#${ids[1]})`);
    expect(discs[0]).toHaveAttribute('fill', 'var(--rest)');
    expect(discs[0]).toHaveAttribute('opacity', '0.85');
    expect(discs[0]!.previousElementSibling).toHaveAttribute('stroke', 'var(--band)');
    expect(container.querySelector('text')).toHaveAttribute('fill', 'var(--ink)');
    expect(container.innerHTML).not.toMatch(/#[0-9a-f]{3,8}["';]|rgb|hsl/i);
  });
});
