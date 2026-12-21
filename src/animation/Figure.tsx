import { useId, useMemo } from 'react';
import type { AnimationClip, Vec2 } from '../domain/model/types';
import { frameView } from './bounds';
import { addPolar } from './ik';
import { poseAt, skeleton } from './pose';
import { RIG } from './rig';

interface FigureProps {
  clip: AnimationClip;
  /** 0..1 nel ciclo. Il chiamante lo calcola dal tempo. */
  phase: number;
  /** true: posa fissa (prima posa del ciclo). */
  reducedMotion?: boolean;
  /** Etichetta accessibile (nome dell'esercizio). */
  title: string;
}

/** Filtro "a gesso" del prototipo. L'id deve essere unico nella pagina. */
export function ChalkFilter({ id }: { id: string }) {
  return (
    <defs>
      <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="2" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="1.6" />
      </filter>
    </defs>
  );
}

/** Da coordinate del mondo (y in alto) a coordinate SVG (y in basso). */
const points = (pts: Vec2[]): string =>
  pts.map(([x, y]) => `${x.toFixed(1)},${(-y).toFixed(1)}`).join(' ');

/** Figura a gesso del Tappetino (REQ-ANI-02). Il componente non ha timer. */
export function Figure({ clip, phase, reducedMotion = false, title }: FigureProps) {
  const filterId = useId();
  const view = useMemo(() => frameView(clip), [clip]);
  const { pose } = poseAt(clip, reducedMotion ? 0 : phase);
  const s = skeleton(pose);
  const neck = addPolar(s.shoulder, RIG.neck, pose.head);
  const limb = (pts: Vec2[], width: number) => (
    <polyline points={points(pts)} strokeWidth={width} />
  );

  return (
    <svg
      role="img"
      aria-label={title}
      viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
      width="100%"
      height="100%"
    >
      <ChalkFilter id={filterId} />
      {clip.mat && (
        <rect
          className="figure-mat"
          x={view.x}
          y={-1}
          width={view.width}
          height={10}
          fill="var(--band)"
        />
      )}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round" filter={`url(#${filterId})`}>
        <g className="figure-far" stroke="var(--soft)">
          {limb([s.shoulder, s.elbowF, s.wristF], 9)}
          {limb([s.hip, s.kneeF, s.ankleF, s.toeF], 10)}
        </g>
        <g className="figure-near" stroke="var(--ink)">
          {limb([s.hip, s.shoulder], 13)}
          {limb([s.shoulder, neck], 7)}
          {limb([s.hip, s.kneeN, s.ankleN, s.toeN], 10)}
          {limb([s.shoulder, s.elbowN, s.wristN], 9)}
        </g>
        <circle
          cx={s.headC[0].toFixed(1)}
          cy={(-s.headC[1]).toFixed(1)}
          r={RIG.headR}
          fill="var(--ink)"
        />
      </g>
    </svg>
  );
}
