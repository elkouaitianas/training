import type { AnimationClip } from '../domain/model/types';
import { poseAt, skeleton } from './pose';
import { RIG } from './rig';

/** Coordinate SVG (y verso il basso). */
export interface ViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Inquadratura automatica: bounding box di tutto il ciclo + margini
 * (pad 6 sui punti, `headR` sulla testa; margini 24 in larghezza, 16 in altezza,
 * 12 per lato, 8 sopra). `minAspect` evita inquadrature troppo strette.
 */
export function frameView(
  clip: AnimationClip,
  opts: { samples?: number; minAspect?: number } = {},
): ViewBox {
  const samples = opts.samples ?? 50;
  const minAspect = opts.minAspect ?? 1.25;
  let x0 = Infinity;
  let x1 = -Infinity;
  let y1 = 0;
  for (let i = 0; i < samples; i++) {
    const s = skeleton(poseAt(clip, i / samples).pose);
    for (const k of Object.keys(s) as (keyof typeof s)[]) {
      const [x, y] = s[k];
      const pad = k === 'headC' ? RIG.headR : 6;
      x0 = Math.min(x0, x - pad);
      x1 = Math.max(x1, x + pad);
      y1 = Math.max(y1, y + pad);
    }
  }
  let w = x1 - x0 + 24;
  const h = y1 + 16;
  if (w < h * minAspect) {
    const extra = h * minAspect - w;
    x0 -= extra / 2;
    w = h * minAspect;
  }
  return { x: x0 - 12, y: -y1 - 8, width: w, height: h };
}
