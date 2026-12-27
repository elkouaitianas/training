// La sagoma sullo schermo (T-929): un SVG ridisegnato a ogni quadro, tra un'analisi e l'altra.
import {
  band,
  between,
  BOX,
  createVisibility,
  scale,
  shapes,
} from '../../../animation/coachFigure';
import type { Frame, Size } from '../../../domain/coach/pose';

const SVG = 'http://www.w3.org/2000/svg';

/** `first` e `size`: punti e immagine al via, che fissano scala e riquadro. */
export function createFigureView(first: NonNullable<Frame>, size: Size, floor: boolean) {
  const element = document.createElementNS(SVG, 'svg');
  const box = floor ? BOX.floor : BOX.standing;
  element.setAttribute('width', String(box.w));
  element.setAttribute('height', String(box.h));
  element.setAttribute('aria-hidden', 'true');
  let image = size;
  let k = 0;
  /** Riquadro e scala seguono l'immagine: cambiano se il telefono ruota. */
  function frame(points: NonNullable<Frame>): void {
    const view = band(points, image, floor);
    const wide = !floor && image.w > image.h ? ' wide' : '';
    element.setAttribute('class', `figure mirror${floor ? ' floor' : ''}${wide}`);
    element.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
    k = scale(points, image);
  }
  frame(first);
  const visibility = createVisibility();
  let solid = visibility(0, first);
  /** Gli ultimi due campioni con una persona, e quando sono arrivati. */
  let from = { t: 0, points: first };
  let to = from;

  return {
    element,
    push(t: number, points: Frame, next: Size = image): void {
      if (!points) return;
      if (next.w !== image.w || next.h !== image.h) {
        image = next;
        frame(points);
      }
      solid = visibility(t, points);
      from = to;
      to = { t, points };
    },
    /** La figura è indietro di un campione: così va da uno all'altro senza inventare. */
    draw(now: number): void {
      const gap = to.t - from.t;
      const step = gap > 0 ? Math.min(1, Math.max(0, (now - to.t) / gap)) : 1;
      const list = shapes(between(from.points, to.points, step), image, k, solid);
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
