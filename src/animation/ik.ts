import type { LimbSpec, Vec2 } from '../domain/model/types';

const rad = (deg: number): number => (deg * Math.PI) / 180;

/** Punto a distanza `len` da `p` nella direzione `deg` (gradi assoluti). */
export function addPolar(p: Vec2, len: number, deg: number): Vec2 {
  return [p[0] + len * Math.cos(rad(deg)), p[1] + len * Math.sin(rad(deg))];
}

/**
 * Cinematica a due ossa: restituisce [articolazione intermedia, estremità].
 * - `fk`: angoli assoluti di primo e secondo osso.
 * - `ik`: l'estremità tende al bersaglio; la distanza è limitata a
 *   [|l1 - l2| + 1e-3, l1 + l2 - 1e-3]. `bend` (±1) sceglie il lato del gomito/ginocchio.
 */
export function solveLimb(root: Vec2, spec: LimbSpec, l1: number, l2: number): [Vec2, Vec2] {
  if ('fk' in spec) {
    const joint = addPolar(root, l1, spec.fk[0]);
    return [joint, addPolar(joint, l2, spec.fk[1])];
  }
  const dx = spec.ik[0] - root[0];
  const dy = spec.ik[1] - root[1];
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
  const th = Math.atan2(dy, dx);
  const al = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d));
  const joint: Vec2 = [
    root[0] + l1 * Math.cos(th + spec.bend * al),
    root[1] + l1 * Math.sin(th + spec.bend * al),
  ];
  return [joint, [root[0] + d * Math.cos(th), root[1] + d * Math.sin(th)]];
}
