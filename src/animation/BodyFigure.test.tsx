import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EXERCISES, exerciseById } from '../content/exercises';
import type { AnimationClip } from '../domain/model/types';
import { BodyFigure } from './BodyFigure';
import { frameView } from './bounds';
import { capsulePath, type Point } from './capsule';
import { poseAt, skeleton } from './pose';

const ZONES = ['torso', 'thigh', 'shin', 'upperArm', 'forearm'];
const squat = exerciseById('squat')!.animation;

/** Geometria attesa, con le misure del prototipo scritte di nuovo qui. */
function geometry(clip: AnimationClip, u: number) {
  const s = skeleton(poseAt(clip, u).pose);
  const w = ([x, y]: Point): Point => [x, -y];
  const sh = w(s.shoulder);
  const c = w(s.headC);
  const k = (12.8 + 10.5) / Math.hypot(c[0] - sh[0], c[1] - sh[1]);
  const head: Point = [sh[0] + (c[0] - sh[0]) * k, sh[1] + (c[1] - sh[1]) * k];
  const part = (pts: Point[], r: number[], cut: number) => ({ pts, r, cut });
  return {
    armF: part([sh, w(s.elbowF), w(s.wristF)], [6, 5, 4.2], 0),
    legF: part([w(s.hip), w(s.kneeF), w(s.ankleF), w(s.toeF)], [9.5, 6.6, 4.4, 4], 0),
    torso: part([w(s.hip), sh], [9.6, 11], 2.5),
    legN: part([w(s.hip), w(s.kneeN), w(s.ankleN), w(s.toeN)], [9.5, 6.6, 4.4, 4], 2.5),
    armN: part([sh, w(s.elbowN), w(s.wristN)], [6, 5, 4.2], 2.5),
    head: part([head], [12.8], 2.5),
  };
}
const segment = (g: { pts: Point[]; r: number[] }, i: number) =>
  capsulePath(g.pts[i]!, g.pts[i + 1]!, g.r[i]!, g.r[i + 1]!);
const chain = (g: { pts: Point[]; r: number[] }) =>
  g.pts
    .slice(1)
    .map((_, i) => segment(g, i))
    .join('');

const viewOf = (c: HTMLElement) =>
  c.querySelector('svg')!.getAttribute('viewBox')!.split(' ').map(Number) as [
    number,
    number,
    number,
    number,
  ];
const zonesOf = (c: HTMLElement) =>
  [...c.querySelectorAll('[data-zone]')].map((e) => e.getAttribute('data-zone')!).sort();

/** Bordi necessari per tutte le forme del ciclo. */
function extent(clip: AnimationClip, samples: number) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < samples; i++) {
    for (const g of Object.values(geometry(clip, i / samples))) {
      g.pts.forEach(([x, y], j) => {
        const r = g.r[j]! + g.cut;
        x0 = Math.min(x0, x - r);
        y0 = Math.min(y0, y - r);
        x1 = Math.max(x1, x + r);
        y1 = Math.max(y1, y + r);
      });
    }
  }
  return { x0, y0, x1, y1 };
}

describe('BodyFigure', () => {
  it.each([0, 0.3, 0.55, 0.8])(
    'REQ-ANI-02 a fase %f disegna le capsule sullo scheletro, nell’ordine del prototipo',
    (phase) => {
      const clip: AnimationClip = { ...squat, focus: ZONES };
      const { container } = render(<BodyFigure clip={clip} phase={phase} />);
      const g = geometry(clip, phase);
      const [x, , width] = viewOf(container);
      const drawn = [...container.querySelector('svg')!.children].map((e) => [
        e.getAttribute('data-part') ?? `lit-${e.getAttribute('data-zone')}`,
        e.getAttribute('d'),
        e.getAttribute('fill'),
        e.getAttribute('stroke'),
      ]);
      const bg = 'var(--l-bg)';
      const ink = 'var(--l-ink)';
      const far = 'var(--l-far)';
      const hot = 'var(--l-hot)';
      expect(drawn).toEqual([
        ['ground', `M${x} 6h${width}`, null, far],
        ['armF', chain(g.armF), far, null],
        ['legF', chain(g.legF), far, null],
        ['torso', chain(g.torso), hot, bg],
        ['legN', chain(g.legN), ink, bg],
        ['lit-shin', segment(g.legN, 1), hot, null],
        ['lit-thigh', segment(g.legN, 0), hot, null],
        ['armN', chain(g.armN), ink, bg],
        ['lit-forearm', segment(g.armN, 1), hot, null],
        ['lit-upperArm', segment(g.armN, 0), hot, null],
        ['head', null, ink, bg],
      ]);
      const head = container.querySelector('[data-part="head"]')!;
      expect(head.getAttribute('r')).toBe('12.8');
      expect(Number(head.getAttribute('cx'))).toBeCloseTo(g.head.pts[0]![0], 2);
      expect(Number(head.getAttribute('cy'))).toBeCloseTo(g.head.pts[0]![1], 2);
    },
  );

  it('REQ-ANI-02 le parti vicine hanno il contorno dello sfondo', () => {
    const { container } = render(<BodyFigure clip={squat} phase={0} />);
    for (const part of ['torso', 'legN', 'armN', 'head']) {
      const e = container.querySelector(`[data-part="${part}"]`)!;
      expect(e).toHaveAttribute('stroke-width', '5');
      expect(e).toHaveAttribute('stroke-linejoin', 'round');
      expect(e).toHaveAttribute('paint-order', 'stroke');
    }
    const ground = container.querySelector('[data-part="ground"]')!;
    expect(ground).toHaveAttribute('stroke-width', '2');
  });

  it('REQ-ANI-02 usa solo i token --l-*, nessun colore nel codice', () => {
    const { container } = render(<BodyFigure clip={squat} phase={0} />);
    for (const e of container.querySelectorAll('[fill], [stroke]')) {
      for (const a of ['fill', 'stroke']) {
        const v = e.getAttribute(a);
        if (v !== null) expect(v).toMatch(/^var\(--l-(bg|ink|far|hot)\)$/);
      }
    }
  });

  it('REQ-ANI-02 il busto è acceso solo se è in focus', () => {
    const { container } = render(<BodyFigure clip={{ ...squat, focus: ['thigh'] }} phase={0} />);
    const torso = container.querySelector('[data-part="torso"]')!;
    expect(torso).toHaveAttribute('fill', 'var(--l-ink)');
    expect(torso).not.toHaveAttribute('data-zone');
    expect(zonesOf(container)).toEqual(['thigh']);
  });

  it('REQ-ANI-02 hot={false}: nessuna zona accesa', () => {
    const clip = { ...squat, focus: ZONES };
    const { container } = render(<BodyFigure clip={clip} phase={0} hot={false} />);
    expect(zonesOf(container)).toEqual([]);
    expect(container.innerHTML).not.toContain('--l-hot');
  });

  it('REQ-NFR-05 con titolo è un’immagine etichettata', () => {
    render(<BodyFigure clip={squat} phase={0} title="Squat" />);
    expect(screen.getByRole('img', { name: 'Squat' })).not.toHaveAttribute('aria-hidden');
  });

  it.each([undefined, ''])('REQ-NFR-05 con titolo %o è decorativa', (title) => {
    const { container } = render(
      <BodyFigure clip={squat} phase={0} {...(title === undefined ? {} : { title })} />,
    );
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).not.toHaveAttribute('role');
    expect(svg).not.toHaveAttribute('aria-label');
  });

  it('REQ-NFR-05 con riduci animazioni resta sulla prima posa', () => {
    const { container, rerender } = render(<BodyFigure clip={squat} phase={0} />);
    const first = container.innerHTML;
    for (const phase of [0.3, 0.5, 0.8]) {
      rerender(<BodyFigure clip={squat} phase={phase} />);
      expect(container.innerHTML).not.toBe(first);
      rerender(<BodyFigure clip={squat} phase={phase} reducedMotion />);
      expect(container.innerHTML).toBe(first);
    }
  });

  it('REQ-ANI-04 un ciclo di fase è una ripetizione completa', () => {
    const { container, rerender } = render(<BodyFigure clip={squat} phase={0.25} />);
    const at = container.innerHTML;
    rerender(<BodyFigure clip={squat} phase={1.25} />);
    expect(container.innerHTML).toBe(at);
  });

  it('REQ-ANI-03 300 render con fase crescente: media < 4 ms', () => {
    const { container, rerender } = render(<BodyFigure clip={squat} phase={0} />);
    const start = performance.now();
    for (let i = 1; i <= 300; i++) rerender(<BodyFigure clip={squat} phase={i / 300} />);
    expect((performance.now() - start) / 300).toBeLessThan(4);
    // L'ultimo disegno è davvero quello della fase finale, uguale alla iniziale.
    const last = container.innerHTML;
    rerender(<BodyFigure clip={squat} phase={0} />);
    expect(container.innerHTML).toBe(last);
  });

  it('REQ-ANI-02 il burpee accende solo coscia e braccio', () => {
    const { container } = render(<BodyFigure clip={exerciseById('burpee')!.animation} phase={0} />);
    expect(zonesOf(container)).toEqual(['thigh', 'upperArm']);
  });

  it('REQ-ANI-02 aggiorna l’inquadratura quando cambia il clip', () => {
    const plank = exerciseById('plank')!.animation;
    const { container, rerender } = render(<BodyFigure clip={squat} phase={0} />);
    const before = viewOf(container);
    rerender(<BodyFigure clip={plank} phase={0} />);
    const fresh = render(<BodyFigure clip={plank} phase={0} />);
    expect(viewOf(container)).toEqual(viewOf(fresh.container));
    expect(viewOf(container)).not.toEqual(before);
  });

  describe.each(EXERCISES.map((e) => [e.id, e.animation] as const))('%s', (_, clip) => {
    it('REQ-ANI-02 60 campioni: nessun NaN, zone accese = focus', () => {
      const { container, rerender } = render(<BodyFigure clip={clip} phase={0} />);
      for (let i = 0; i < 60; i++) {
        rerender(<BodyFigure clip={clip} phase={i / 60} />);
        expect(container.innerHTML).not.toMatch(/NaN|Infinity|undefined/);
        expect(zonesOf(container)).toEqual([...clip.focus].sort());
      }
      expect(clip.focus.every((z) => ZONES.includes(z))).toBe(true);
    });

    it('REQ-ANI-02 nessun taglio e riquadro allargato solo quanto serve', () => {
      const { container } = render(<BodyFigure clip={clip} phase={0} />);
      const [x, y, width, height] = viewOf(container);
      const need = extent(clip, 600);
      expect(need.x0).toBeGreaterThanOrEqual(x);
      expect(need.y0).toBeGreaterThanOrEqual(y);
      expect(need.x1).toBeLessThanOrEqual(x + width + 1e-6);
      expect(need.y1).toBeLessThanOrEqual(y + height + 1e-6);
      // Lati e base restano quelli di frameView; in alto sale solo quanto serve.
      const base = frameView(clip);
      expect([x, width]).toEqual([base.x, base.width]);
      expect(y).toBe(Math.min(base.y, Math.floor(extent(clip, 120).y0)));
      expect(y + height).toBeCloseTo(base.y + base.height, 6);
    });
  });
});

describe('dorso curvo (REQ-ANI-02)', () => {
  const cat = exerciseById('gatto-e-mucca')!.animation;
  const torsoAt = (clip: AnimationClip, phase: number): string =>
    render(<BodyFigure clip={clip} phase={phase} />)
      .container.querySelector('[data-part="torso"]')!
      .getAttribute('d')!;

  /** Catena attesa: 8 capsule sulla parabola che passa a `bend` unità dal centro del tronco. */
  function curved(clip: AnimationClip, phase: number): { d: string; top: number } {
    const { pose } = poseAt(clip, phase);
    const s = skeleton(pose);
    const bend = pose.spine!;
    const angle = (pose.torso * Math.PI) / 180;
    const points: Point[] = Array.from({ length: 9 }, (_, i) => {
      const u = i / 8;
      const off = 4 * u * (1 - u) * bend;
      return [
        s.hip[0] + (s.shoulder[0] - s.hip[0]) * u - Math.sin(angle) * off,
        -(s.hip[1] + (s.shoulder[1] - s.hip[1]) * u + Math.cos(angle) * off),
      ];
    });
    // Raggi da 9,6 (bacino) a 11 (spalle), a passi uguali.
    const r = [9.6, 9.775, 9.95, 10.125, 10.3, 10.475, 10.65, 10.825, 11];
    return {
      d: chain({ pts: points, r }),
      top: Math.min(...points.map((p) => p[1])) - 11 - 2.5,
    };
  }

  it.each([0, 0.3, 0.5, 0.8])(
    'REQ-ANI-02 gatto e mucca a fase %f: tronco pieno, acceso e con il contorno',
    (phase) => {
      const { container } = render(<BodyFigure clip={cat} phase={phase} />);
      const torso = container.querySelector('[data-part="torso"]')!;
      expect(torso.getAttribute('d')).toBe(curved(cat, phase).d);
      expect(torso).toHaveAttribute('fill', 'var(--l-hot)');
      expect(torso).toHaveAttribute('paint-order', 'stroke');
    },
  );

  it('REQ-ANI-02 con spine = 0 il tronco è la capsula di sempre', () => {
    const flat: AnimationClip = {
      ...cat,
      poses: Object.fromEntries(Object.entries(cat.poses).map(([k, p]) => [k, { ...p, spine: 0 }])),
    };
    const g = geometry(flat, 0);
    expect(torsoAt(flat, 0)).toBe(chain(g.torso));
  });

  it('REQ-ANI-02 il riquadro comprende il dorso, anche se sale più della testa', () => {
    const high: AnimationClip = {
      ...cat,
      poses: Object.fromEntries(
        Object.entries(cat.poses).map(([k, p]) => [k, { ...p, spine: 60 }]),
      ),
    };
    const { container } = render(<BodyFigure clip={high} phase={0} />);
    const [, y] = viewOf(container);
    let need = Infinity;
    for (let i = 0; i < 120; i++) need = Math.min(need, curved(high, i / 120).top);
    expect(y).toBe(Math.floor(need));
  });
});
