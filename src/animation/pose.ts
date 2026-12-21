import type { AnimationClip, LimbSpec, Pose, Vec2 } from '../domain/model/types';
import { addPolar, solveLimb } from './ik';
import { RIG } from './rig';

export interface Skeleton {
  hip: Vec2;
  shoulder: Vec2;
  headC: Vec2;
  elbowN: Vec2;
  wristN: Vec2;
  elbowF: Vec2;
  wristF: Vec2;
  kneeN: Vec2;
  ankleN: Vec2;
  kneeF: Vec2;
  ankleF: Vec2;
  toeN: Vec2;
  toeF: Vec2;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** easeInOutSine */
const ease = (t: number): number => 0.5 - 0.5 * Math.cos(Math.PI * t);
const lerpVec = (a: Vec2, b: Vec2, t: number): Vec2 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

function lerpLimb(a: LimbSpec, b: LimbSpec, t: number): LimbSpec {
  if ('ik' in a) {
    if (!('ik' in b)) throw new Error('Un arto non può mescolare ik e fk tra le pose');
    // arc: sollevamento a metà traiettoria, max(arcA, arcB) × sin(πt)
    const arc = Math.max(a.arc ?? 0, b.arc ?? 0) * Math.sin(Math.PI * t);
    return {
      ik: [lerp(a.ik[0], b.ik[0], t), lerp(a.ik[1], b.ik[1], t) + arc],
      bend: a.bend,
    };
  }
  if (!('fk' in b)) throw new Error('Un arto non può mescolare ik e fk tra le pose');
  return { fk: lerpVec(a.fk, b.fk, t) };
}

/** Interpolazione lineare tra due pose (t ∈ [0,1], senza easing). */
export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  return {
    label: t < 0.5 ? a.label : b.label,
    hip: lerpVec(a.hip, b.hip, t),
    torso: lerp(a.torso, b.torso, t),
    head: lerp(a.head, b.head, t),
    armN: lerpLimb(a.armN, b.armN, t),
    armF: lerpLimb(a.armF, b.armF, t),
    legN: lerpLimb(a.legN, b.legN, t),
    legF: lerpLimb(a.legF, b.legF, t),
    footN: lerp(a.footN, b.footN, t),
    footF: lerp(a.footF, b.footF, t),
  };
}

/** Punti chiave della figura in coordinate del mondo (y verso l'alto). */
export function skeleton(p: Pose): Skeleton {
  const hip = p.hip;
  const shoulder = addPolar(hip, RIG.torso, p.torso);
  const headC = addPolar(shoulder, RIG.neck + RIG.headR, p.head);
  const [elbowN, wristN] = solveLimb(shoulder, p.armN, RIG.upperArm, RIG.forearm);
  const [elbowF, wristF] = solveLimb(shoulder, p.armF, RIG.upperArm, RIG.forearm);
  const [kneeN, ankleN] = solveLimb(hip, p.legN, RIG.thigh, RIG.shin);
  const [kneeF, ankleF] = solveLimb(hip, p.legF, RIG.thigh, RIG.shin);
  return {
    hip,
    shoulder,
    headC,
    elbowN,
    wristN,
    elbowF,
    wristF,
    kneeN,
    ankleN,
    kneeF,
    ankleF,
    toeN: addPolar(ankleN, RIG.foot, p.footN),
    toeF: addPolar(ankleF, RIG.foot, p.footF),
  };
}

function poseOf(clip: AnimationClip, name: string): Pose {
  const pose = clip.poses[name];
  if (!pose) throw new Error(`Posa mancante: ${name}`);
  return pose;
}

/** Posa al punto u del ciclo (modulo 1), con pause (hold) sulle pose chiave. */
export function poseAt(clip: AnimationClip, u: number): { pose: Pose; label: string } {
  const n = clip.cycle.length;
  if (n === 0) throw new Error('Ciclo vuoto');
  const uu = ((u % 1) + 1) % 1;
  const slot = 1 / n;
  const i = Math.min(n - 1, Math.floor(uu / slot));
  const local = (uu - i * slot) / slot;
  const cur = clip.cycle[i]!;
  const next = clip.cycle[(i + 1) % n]!;
  const hold = cur.hold;
  const t = local < hold ? 0 : ease((local - hold) / (1 - hold));
  const a = poseOf(clip, cur.pose);
  const b = poseOf(clip, next.pose);
  return {
    pose: lerpPose(a, b, t),
    label: local < hold || t < 0.5 ? a.label : b.label,
  };
}

/** Durata di un ciclo in secondi (REQ-ANI-04). */
export function cycleSeconds(secondsPerRep: number, clip: AnimationClip): number {
  return secondsPerRep * clip.repsPerCycle;
}
