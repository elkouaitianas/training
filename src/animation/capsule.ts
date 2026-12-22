/** Contorni delle capsule rastremate (REQ-ANI-02). Coordinate SVG, y verso il basso. */
export type Point = readonly [number, number];

/** Due decimali: con uno solo gli archi a mezzo cerchio si deformano in modo visibile. */
const f = (v: number): string => v.toFixed(2);

/** Cerchio intero, percorso nello stesso verso delle capsule: le sovrapposizioni non bucano. */
function circlePath([x, y]: Point, r: number): string {
  return `M${f(x - r)} ${f(y)}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0z`;
}

/**
 * Contorno di una capsula: i cerchi (p, r1) e (q, r2) uniti dalle tangenti esterne.
 * Se un cerchio contiene l'altro (o quasi) resta solo il cerchio più grande.
 */
export function capsulePath(p: Point, q: Point, r1: number, r2: number): string {
  const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
  if (d <= Math.abs(r1 - r2) + 0.1) return r1 >= r2 ? circlePath(p, r1) : circlePath(q, r2);
  const t = Math.atan2(q[1] - p[1], q[0] - p[0]);
  const a = Math.acos((r1 - r2) / d);
  const at = (c: Point, r: number, g: number) =>
    `${f(c[0] + r * Math.cos(g))} ${f(c[1] + r * Math.sin(g))}`;
  return (
    `M${at(p, r1, t + a)}A${r1} ${r1} 0 ${a < Math.PI / 2 ? 1 : 0} 1 ${at(p, r1, t - a)}` +
    `L${at(q, r2, t - a)}A${r2} ${r2} 0 ${a > Math.PI / 2 ? 1 : 0} 1 ${at(q, r2, t + a)}Z`
  );
}
