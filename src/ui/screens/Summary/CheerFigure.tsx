import { capsulePath, type Point } from '../../../animation/capsule';

/*
 * La figura del finale, di fronte, con le capsule e le proporzioni della figura dell'app
 * (REQ-RUN-15). È un disegno a sé: il rig di profilo non cambia. Suolo a y = 0, y verso il basso.
 */
const LEG = [9.5, 6.6, 4.4] as const;
const ARM = [6, 5, 4.2] as const;
const HEAD_R = 12.8;
const HIP_Y = -82;
const SHOULDER_Y = -132;

/** Contorno color sfondo che stacca le parti vicine, come nella figura dell'app. */
const CUT_PROPS = {
  stroke: 'var(--l-bg)',
  strokeWidth: 3,
  strokeLinejoin: 'round',
  paintOrder: 'stroke',
} as const;

/** Lato: -1 sinistra, 1 destra. */
const SIDES = [-1, 1] as const;

const leg = (s: number) =>
  capsulePath([s * 7, HIP_Y], [s * 14, -43], LEG[0], LEG[1]) +
  capsulePath([s * 14, -43], [s * 21, -5], LEG[1], LEG[2]);

interface Arm {
  shoulder: Point;
  elbow: Point;
  wrist: Point;
}

/** Braccia in alto (esulta) o lungo i fianchi (in piedi). */
const arm = (s: number, up: boolean): Arm => ({
  shoulder: [s * 13, SHOULDER_Y],
  elbow: up ? [s * 38, -144] : [s * 22, -104],
  wrist: up ? [s * 48, -176] : [s * 25, -77],
});

const pivot = ([x, y]: Point) => ({ transformOrigin: `${x}px ${y}px` });

export function CheerFigure({ cheer }: { cheer: boolean }) {
  return (
    <svg
      className={cheer ? 'summary-figure summary-cheer' : 'summary-figure'}
      data-pose={cheer ? 'cheer' : 'stand'}
      viewBox="-62 -186 124 190"
      aria-hidden
    >
      <path data-part="ground" d="M-60 1H60" stroke="var(--l-far)" strokeWidth={2} />
      <g className="summary-body-figure">
        <path
          data-part="torso"
          d={
            capsulePath([0, HIP_Y - 8], [0, SHOULDER_Y + 4], 10.5, 13.5) +
            capsulePath([-12, SHOULDER_Y], [12, SHOULDER_Y], ARM[0], ARM[0])
          }
          fill="var(--l-ink)"
        />
        {/* Un solo tracciato: tra le due gambe non resta un filo di contorno. */}
        <path data-part="legs" d={SIDES.map(leg).join('')} fill="var(--l-hot)" {...CUT_PROPS} />
        {SIDES.map((s) => {
          const { shoulder, elbow, wrist } = arm(s, cheer);
          return (
            <g
              key={s}
              className={s < 0 ? 'summary-arm summary-arm-left' : 'summary-arm'}
              style={pivot(shoulder)}
              fill="var(--l-ink)"
            >
              <path data-part="upperArm" d={capsulePath(shoulder, elbow, ARM[0], ARM[1])} />
              <g className="summary-forearm" style={pivot(elbow)}>
                <path data-part="forearm" d={capsulePath(elbow, wrist, ARM[1], ARM[2])} />
              </g>
            </g>
          );
        })}
        <circle data-part="head" cx={0} cy={-161} r={HEAD_R} fill="var(--l-ink)" />
      </g>
    </svg>
  );
}
