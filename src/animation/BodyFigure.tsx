import { useMemo } from 'react';
import type { AnimationClip } from '../domain/model/types';
import { frameView, type ViewBox } from './bounds';
import { capsulePath, type Point } from './capsule';
import { poseAt, skeleton } from './pose';
import { RIG } from './rig';

interface BodyFigureProps {
  clip: AnimationClip;
  /** 0..1 nel ciclo. Il chiamante lo calcola dal tempo. */
  phase: number;
  /** true: posa fissa (prima posa del ciclo). */
  reducedMotion?: boolean;
  /** Etichetta accessibile. Senza titolo (o con "") la figura è decorativa. */
  title?: string;
  /** false: nessuna zona accesa. */
  hot?: boolean;
}

/** Raggi delle capsule, dal centro del corpo verso l'estremità. */
const LEG = [9.5, 6.6, 4.4, 4] as const;
const ARM = [6, 5, 4.2] as const;
const TORSO = [9.6, 11] as const;
/** Tratti di capsula di un tronco curvo. */
const SPINE_STEPS = 8;
const SPINE_RADII = Array.from({ length: SPINE_STEPS + 1 }, (_, i) =>
  Number((TORSO[0] + ((TORSO[1] - TORSO[0]) * i) / SPINE_STEPS).toFixed(3)),
);
const HEAD_R = 12.8;
/** Distanza tra la spalla e il bordo della testa: la testa è staccata dal busto. */
const HEAD_GAP = 10.5;
/** Contorno color sfondo che stacca le parti vicine. Metà sporge dalla forma. */
const CUT = 5;
const GROUND_Y = 6;
/** Campioni del ciclo per l'inquadratura. */
const SAMPLES = 120;

const CUT_PROPS = {
  stroke: 'var(--l-bg)',
  strokeWidth: CUT,
  strokeLinejoin: 'round',
  paintOrder: 'stroke',
} as const;

/**
 * Asse del tronco in coordinate SVG. Con `bend` = 0 sono i due estremi. Altrimenti è una
 * parabola che passa a `bend` unità dal centro della retta bacino–spalle.
 */
function spineOf(hip: Point, shoulder: Point, bend: number): Point[] {
  if (bend === 0) return [hip, shoulder];
  const dx = shoulder[0] - hip[0];
  const dy = shoulder[1] - hip[1];
  const len = Math.hypot(dx, dy);
  // Normale a sinistra del verso bacino → spalle (y del disegno verso il basso).
  const nx = dy / len;
  const ny = -dx / len;
  return SPINE_RADII.map((_, i) => {
    const u = i / SPINE_STEPS;
    const off = 4 * u * (1 - u) * bend;
    return [hip[0] + dx * u + nx * off, hip[1] + dy * u + ny * off];
  });
}

/** Punti della figura in coordinate SVG. */
function bodyAt(clip: AnimationClip, phase: number) {
  const { pose } = poseAt(clip, phase);
  const s = skeleton(pose);
  const w = ([x, y]: Point): Point => [x, -y];
  const hip = w(s.hip);
  const shoulder = w(s.shoulder);
  const c = w(s.headC);
  const k = (HEAD_R + HEAD_GAP) / (RIG.neck + RIG.headR);
  const head: Point = [
    shoulder[0] + (c[0] - shoulder[0]) * k,
    shoulder[1] + (c[1] - shoulder[1]) * k,
  ];
  return {
    torso: spineOf(hip, shoulder, pose.spine ?? 0),
    legN: [hip, w(s.kneeN), w(s.ankleN), w(s.toeN)],
    legF: [hip, w(s.kneeF), w(s.ankleF), w(s.toeF)],
    armN: [shoulder, w(s.elbowN), w(s.wristN)],
    armF: [shoulder, w(s.elbowF), w(s.wristF)],
    head,
  };
}

/** Catena di capsule: un raggio per ogni punto. */
const chain = (pts: Point[], r: readonly number[]): string =>
  pts
    .slice(1)
    .map((p, i) => capsulePath(pts[i]!, p, r[i]!, r[i + 1]!))
    .join('');

/**
 * `frameView`, alzato quanto serve alla testa (più grande e più lontana di quella del rig)
 * e al dorso arrotondato.
 * Sui lati e in basso i margini di `frameView` bastano: lo controllano i test su ogni esercizio.
 */
function bodyView(clip: AnimationClip): ViewBox {
  const v = frameView(clip);
  let top = v.y;
  const curved = Object.values(clip.poses).some((p) => p.spine);
  for (let i = 0; i < SAMPLES; i++) {
    const b = bodyAt(clip, i / SAMPLES);
    const headTop = b.head[1] - HEAD_R - CUT / 2;
    const backTop = curved ? Math.min(...b.torso.map((p) => p[1])) - TORSO[1] - CUT / 2 : headTop;
    top = Math.min(top, Math.floor(headTop), Math.floor(backTop));
  }
  return { x: v.x, y: top, width: v.width, height: v.y + v.height - top };
}

/**
 * Figura a capsule con la zona che lavora accesa (REQ-ANI-02, D-068). Il componente non ha timer.
 * I colori vengono dai token `--l-*`.
 */
export function BodyFigure({
  clip,
  phase,
  reducedMotion = false,
  title,
  hot = true,
}: BodyFigureProps) {
  const view = useMemo(() => bodyView(clip), [clip]);
  const b = bodyAt(clip, reducedMotion ? 0 : phase);
  const on = (zone: string) => hot && clip.focus.includes(zone);
  /** Tratto `i` di un arto vicino, ridisegnato acceso. */
  const lit = (zone: string, pts: Point[], i: number, r: readonly number[]) =>
    on(zone) && (
      <path
        data-zone={zone}
        d={capsulePath(pts[i]!, pts[i + 1]!, r[i]!, r[i + 1]!)}
        fill="var(--l-hot)"
      />
    );

  return (
    <svg
      {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}
      viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
      width="100%"
      height="100%"
    >
      <path
        data-part="ground"
        d={`M${view.x} ${GROUND_Y}h${view.width}`}
        stroke="var(--l-far)"
        strokeWidth={2}
      />
      <path data-part="armF" d={chain(b.armF, ARM)} fill="var(--l-far)" />
      <path data-part="legF" d={chain(b.legF, LEG)} fill="var(--l-far)" />
      <path
        data-part="torso"
        data-zone={on('torso') ? 'torso' : undefined}
        d={chain(b.torso, b.torso.length > 2 ? SPINE_RADII : TORSO)}
        fill={on('torso') ? 'var(--l-hot)' : 'var(--l-ink)'}
        {...CUT_PROPS}
      />
      <path data-part="legN" d={chain(b.legN, LEG)} fill="var(--l-ink)" {...CUT_PROPS} />
      {lit('shin', b.legN, 1, LEG)}
      {lit('thigh', b.legN, 0, LEG)}
      <path data-part="armN" d={chain(b.armN, ARM)} fill="var(--l-ink)" {...CUT_PROPS} />
      {lit('forearm', b.armN, 1, ARM)}
      {lit('upperArm', b.armN, 0, ARM)}
      <circle
        data-part="head"
        cx={b.head[0].toFixed(2)}
        cy={b.head[1].toFixed(2)}
        r={HEAD_R}
        fill="var(--l-ink)"
        {...CUT_PROPS}
      />
    </svg>
  );
}
