// Figura "Capsule con la zona che lavora accesa", disegnata sullo scheletro reale dell'app.
import { frameView } from '../../../src/animation/bounds';
import { poseAt, skeleton, cycleSeconds } from '../../../src/animation/pose';
import type { Exercise, Vec2 } from '../../../src/domain/model/types';

type P = readonly [number, number];
const n = (v: number) => v.toFixed(1);

/** Capsula rastremata: contorno di due cerchi (raggi r1, r2) e delle loro tangenti. */
function cap(p: P, q: P, r1: number, r2: number): string {
  const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
  if (d <= Math.abs(r1 - r2) + 0.1) {
    const r = Math.max(r1, r2);
    return `M${n(p[0] - r)} ${n(p[1])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  }
  const t = Math.atan2(q[1] - p[1], q[0] - p[0]);
  const a = Math.acos((r1 - r2) / d);
  const at = (c: P, r: number, g: number) =>
    `${n(c[0] + r * Math.cos(g))} ${n(c[1] + r * Math.sin(g))}`;
  return (
    `M${at(p, r1, t + a)}A${r1} ${r1} 0 ${a < Math.PI / 2 ? 1 : 0} 1 ${at(p, r1, t - a)}` +
    `L${at(q, r2, t - a)}A${r2} ${r2} 0 ${a > Math.PI / 2 ? 1 : 0} 1 ${at(q, r2, t + a)}Z`
  );
}

const LEG = [9.5, 6.6, 4.4, 4];
const ARM = [6, 5, 4.2];
const HEAD = 12.8;
const GAP = 10.5;

const limb = (pts: P[], r: number[]) =>
  pts.slice(1).map((p, i) => cap(pts[i]!, p, r[i]!, r[i + 1]!)).join('');
const cut = 'stroke="var(--bg)" stroke-width="5" stroke-linejoin="round" paint-order="stroke"';

export function viewBoxOf(ex: Exercise): string {
  const v = frameView(ex.animation);
  return `${n(v.x - 6)} ${n(v.y - 6)} ${n(v.width + 12)} ${n(v.height + 12)}`;
}

/** Contenuto SVG al tempo `ms`. Le zone accese sono `focus` dell'esercizio. */
export function figure(ex: Exercise, ms: number, hot: boolean): string {
  const clip = ex.animation;
  const s = skeleton(poseAt(clip, ms / 1000 / cycleSeconds(ex.secondsPerRep, clip)).pose);
  const w = (v: Vec2): P => [v[0], -v[1]];
  const hip = w(s.hip);
  const sh = w(s.shoulder);
  const legN = [hip, w(s.kneeN), w(s.ankleN), w(s.toeN)];
  const legF = [hip, w(s.kneeF), w(s.ankleF), w(s.toeF)];
  const armN = [sh, w(s.elbowN), w(s.wristN)];
  const armF = [sh, w(s.elbowF), w(s.wristF)];
  const h = w(s.headC);
  const d = Math.hypot(h[0] - sh[0], h[1] - sh[1]);
  const k = (HEAD + GAP) / d;
  const head: P = [sh[0] + (h[0] - sh[0]) * k, sh[1] + (h[1] - sh[1]) * k];
  const on = (z: string) => hot && clip.focus.includes(z);
  const path = (dd: string, fill: string, x = '') => `<path d="${dd}" fill="var(--${fill})" ${x}/>`;
  const seg = (z: string, pts: P[], i: number, r: number[]) =>
    on(z) ? path(cap(pts[i]!, pts[i + 1]!, r[i]!, r[i + 1]!), 'hot') : '';
  const v = frameView(clip);
  return (
    `<path d="M${n(v.x)} 6H${n(v.x + v.width)}" stroke="var(--far)" stroke-width="2"/>` +
    path(limb(armF, ARM), 'far') +
    path(limb(legF, LEG), 'far') +
    path(cap(hip, sh, 9.6, 11), on('torso') ? 'hot' : 'ink', cut) +
    path(limb(legN, LEG), 'ink', cut) +
    seg('shin', legN, 1, LEG) +
    seg('thigh', legN, 0, LEG) +
    path(limb(armN, ARM), 'ink', cut) +
    seg('forearm', armN, 1, ARM) +
    seg('upperArm', armN, 0, ARM) +
    `<circle cx="${n(head[0])}" cy="${n(head[1])}" r="${HEAD}" fill="var(--ink)" ${cut}/>`
  );
}
