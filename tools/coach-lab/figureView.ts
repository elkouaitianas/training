// La sagoma sullo schermo (T-929): un SVG ridisegnato a ogni quadro, tra un'analisi e l'altra.
import {
  band,
  between,
  BOX,
  createVisibility,
  scale,
  shapes,
} from '../../src/animation/coachFigure';
import type { Frame, Size } from '../../src/domain/coach/pose';

const SVG = 'http://www.w3.org/2000/svg';

/** `first`: i punti al via, che fissano scala e riquadro. */
export function createFigureView(first: NonNullable<Frame>, size: Size, floor: boolean) {
  const element = document.createElementNS(SVG, 'svg');
  const box = floor ? BOX.floor : BOX.standing;
  const view = band(first, size, floor);
  element.setAttribute('class', floor ? 'figure mirror floor' : 'figure mirror');
  element.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
  element.setAttribute('width', String(box.w));
  element.setAttribute('height', String(box.h));
  element.setAttribute('aria-hidden', 'true');
  const k = scale(first, size);
  const visibility = createVisibility();
  let solid = visibility(0, first);
  /** Gli ultimi due campioni con una persona, e quando sono arrivati. */
  let from = { t: 0, points: first };
  let to = from;

  return {
    element,
    push(t: number, points: Frame): void {
      if (!points) return;
      solid = visibility(t, points);
      from = to;
      to = { t, points };
    },
    /** La figura è indietro di un campione: così va da uno all'altro senza inventare. */
    draw(now: number): void {
      const gap = to.t - from.t;
      const step = gap > 0 ? Math.min(1, Math.max(0, (now - to.t) / gap)) : 1;
      const list = shapes(between(from.points, to.points, step), size, k, solid);
      while (element.childElementCount < list.length) {
        element.append(document.createElementNS(SVG, 'path'));
      }
      while (element.childElementCount > list.length) element.lastElementChild!.remove();
      list.forEach(({ d, opacity }, i) => {
        const path = element.children[i]!;
        path.setAttribute('d', d);
        path.setAttribute('opacity', String(opacity));
      });
    },
  };
}
