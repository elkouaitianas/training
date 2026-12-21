import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { AnimationClip, LimbSpec, Pose, Vec2 } from '../../src/domain/model/types';
import { poseAt, skeleton } from '../../src/animation/pose';
import { RIG } from '../../src/animation/rig';
import {
  SAMPLE_CLIP,
  addPose,
  animationErrors,
  deletePose,
  dragHandle,
  handles,
  parseClipJson,
  renamePose,
  setClipLimbMode,
  setLimbMode,
  toClipJson,
  type Handle,
  type LimbName,
} from './editing';

const dist = (a: Vec2, b: Vec2): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const cross = (a: Vec2, b: Vec2): number => a[0] * b[1] - a[1] * b[0];
const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const angle = (a: Vec2, b: Vec2): number => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
/** Differenza tra angoli, modulo 360. */
const angDiff = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);

const ikLeg = (x: number): LimbSpec => ({ ik: [x, 5], bend: 1 });
// Posa di prova: gambe e braccio vicino ik, braccio lontano fk.
const base = (over: Partial<Pose> = {}): Pose => ({
  label: 'P',
  hip: [0, 80],
  torso: 80,
  head: 85,
  armN: { ik: [25, 105], bend: -1, arc: 7 },
  armF: { fk: [-60, -100] },
  legN: ikLeg(5),
  legF: { fk: [-80, -95] },
  footN: 10,
  footF: -20,
  ...over,
});

describe('handles', () => {
  it('REQ-ANI-05: le posizioni delle maniglie coincidono con skeleton()', () => {
    const p = base();
    const s = skeleton(p);
    const h = handles(p);
    expect(h.hip).toEqual(s.hip);
    expect(h.shoulder).toEqual(s.shoulder);
    expect(h.head).toEqual(s.headC);
    expect(h.wristN).toEqual(s.wristN);
    expect(h.kneeF).toEqual(s.kneeF);
    expect(h.toeF).toEqual(s.toeF);
    expect(Object.keys(h)).toHaveLength(13);
  });
});

describe('dragHandle: anca', () => {
  it('REQ-ANI-05: hip sposta solo l’anca; le estremità ik restano ferme, quelle fk seguono', () => {
    const p = base({ legN: ikLeg(5), armN: { ik: [20, 110], bend: -1 } });
    const to: Vec2 = [6, 84];
    const q = dragHandle(p, 'hip', to);
    expect(q.hip).toEqual(to);
    expect({ ...q, hip: p.hip }).toEqual(p);
    const a = handles(p);
    const b = handles(q);
    // ik: caviglia e polso fermi (sono raggiungibili)
    expect(b.ankleN[0]).toBeCloseTo(a.ankleN[0], 6);
    expect(b.ankleN[1]).toBeCloseTo(a.ankleN[1], 6);
    expect(b.wristN[0]).toBeCloseTo(a.wristN[0], 6);
    expect(b.wristN[1]).toBeCloseTo(a.wristN[1], 6);
    // fk: seguono l'anca dello stesso spostamento
    expect(b.ankleF[0]).toBeCloseTo(a.ankleF[0] + 6, 9);
    expect(b.ankleF[1]).toBeCloseTo(a.ankleF[1] + 4, 9);
    expect(b.wristF[0]).toBeCloseTo(a.wristF[0] + 6, 9);
    expect(b.wristF[1]).toBeCloseTo(a.wristF[1] + 4, 9);
  });
});

describe('dragHandle: spalla e testa', () => {
  it('REQ-ANI-05: shoulder cambia solo torso, verso la posizione indicata', () => {
    const p = base();
    const q = dragHandle(p, 'shoulder', [60, 80 + 60]); // direzione 45° dall'anca
    expect(q.torso).toBeCloseTo(45, 6);
    expect({ ...q, torso: p.torso }).toEqual(p);
    const s = skeleton(q).shoulder;
    expect(angle(q.hip, s)).toBeCloseTo(45, 6);
    expect(dist(q.hip, s)).toBeCloseTo(RIG.torso, 9);
  });

  it('REQ-ANI-05: head cambia solo l’angolo head, misurato dalla spalla', () => {
    const p = base();
    const sh = skeleton(p).shoulder;
    const q = dragHandle(p, 'head', [sh[0] - 40, sh[1]]); // a sinistra della spalla
    expect(q.head).toBeCloseTo(180, 6);
    expect({ ...q, head: p.head }).toEqual(p);
    expect(dist(sh, skeleton(q).headC)).toBeCloseTo(RIG.neck + RIG.headR, 9);
  });

  it('REQ-ANI-05: gli angoli non saltano di 360° attraversando ±180 (interpolazione corretta)', () => {
    const p = base({ torso: 170 });
    const q = dragHandle(p, 'shoulder', [p.hip[0] - 50, p.hip[1] - 9]); // ≈ 190° = −170°
    expect(q.torso).toBeGreaterThan(180);
    expect(q.torso).toBeLessThan(200);
    const r = dragHandle(base({ head: -175 }), 'head', [
      skeleton(base()).shoulder[0] - 30,
      skeleton(base()).shoulder[1] + 3,
    ]);
    expect(r.head).toBeLessThan(-170);
    expect(r.head).toBeGreaterThan(-190);
  });
});

describe('dragHandle: polso e caviglia', () => {
  it('REQ-ANI-05: polso/caviglia di un arto ik cambia solo il bersaglio ik (bend e arc restano)', () => {
    const p = base();
    const q = dragHandle(p, 'wristN', [44, 55]);
    expect(q.armN).toEqual({ ik: [44, 55], bend: -1, arc: 7 });
    expect({ ...q, armN: p.armN }).toEqual(p);
    const r = dragHandle(p, 'ankleN', [12, 9]);
    expect(r.legN).toEqual({ ik: [12, 9], bend: 1 });
    expect({ ...r, legN: p.legN }).toEqual(p);
  });

  it('REQ-ANI-05: polso fk raggiungibile: l’estremità arriva su `to`, l’arto resta fk, il lato del gomito è quello attuale', () => {
    const p = base();
    const root = skeleton(p).shoulder;
    const to: Vec2 = [root[0] + 25, root[1] - 30]; // distanza ≈ 39, raggiungibile
    const q = dragHandle(p, 'wristF', to);
    expect('fk' in q.armF).toBe(true);
    const s = skeleton(q);
    expect(s.wristF[0]).toBeCloseTo(to[0], 6);
    expect(s.wristF[1]).toBeCloseTo(to[1], 6);
    expect(dist(s.shoulder, s.elbowF)).toBeCloseTo(RIG.upperArm, 9);
    expect(dist(s.elbowF, s.wristF)).toBeCloseTo(RIG.forearm, 9);
    // il gomito resta dallo stesso lato dell'asse spalla→polso di prima
    const before = skeleton(p);
    const was = cross(sub(before.wristF, before.shoulder), sub(before.elbowF, before.shoulder));
    const now = cross(sub(s.wristF, s.shoulder), sub(s.elbowF, s.shoulder));
    expect(Math.sign(now)).toBe(Math.sign(was));
    expect({ ...q, armF: p.armF }).toEqual(p);
  });

  it('REQ-ANI-05: caviglia fk raggiungibile: il ginocchio resta dal lato attuale', () => {
    const p = base();
    const to: Vec2 = [p.hip[0] + 20, p.hip[1] - 60]; // distanza ≈ 63, raggiungibile (max 86)
    const q = dragHandle(p, 'ankleF', to);
    const s = skeleton(q);
    expect(s.ankleF[0]).toBeCloseTo(to[0], 6);
    expect(s.ankleF[1]).toBeCloseTo(to[1], 6);
    const before = skeleton(p);
    const was = cross(sub(before.ankleF, before.hip), sub(before.kneeF, before.hip));
    expect(Math.sign(cross(sub(s.ankleF, s.hip), sub(s.kneeF, s.hip)))).toBe(Math.sign(was));
    expect('fk' in q.legF).toBe(true);
    expect({ ...q, legF: p.legF }).toEqual(p);
  });

  it('REQ-ANI-05: polso fk: il bend è quello del lato attuale del giunto, non il predefinito', () => {
    // Gomito/ginocchio sul lato opposto al predefinito (braccia −1, gambe +1).
    const sideOf = (p: Pose, limb: LimbName): number => {
      const s = skeleton(p);
      const root = limb === 'armN' ? s.shoulder : s.hip;
      const [joint, end] = limb === 'armN' ? [s.elbowN, s.wristN] : [s.kneeN, s.ankleN];
      return cross(sub(end, root), sub(joint, root));
    };
    const arm = base({ armN: { fk: [-60, -150] } });
    const leg = base({ legN: { fk: [-110, -60] } });
    expect(sideOf(arm, 'armN')).toBeGreaterThan(0); // lato +1: non è quello predefinito (−1)
    expect(sideOf(leg, 'legN')).toBeLessThan(0); // lato −1: non è quello predefinito (+1)
    for (const [p, h, limb] of [
      [arm, 'wristN', 'armN'],
      [leg, 'ankleN', 'legN'],
    ] as const) {
      const before = handles(p);
      const end = before[h];
      const q = dragHandle(p, h, [end[0] + 0.5, end[1] - 0.5]); // spostamento piccolo
      const after = handles(q);
      const j = limb === 'armN' ? 'elbowN' : 'kneeN';
      expect(dist(after[j], before[j])).toBeLessThan(1); // il giunto non salta dall'altra parte
      expect(Math.sign(sideOf(q, limb))).toBe(Math.sign(sideOf(p, limb)));
    }
  });

  it('REQ-ANI-05: polso fk con arto teso: bend predefinito (braccia −1, gambe +1)', () => {
    const p = base({ armN: { fk: [-90, -90] }, legN: { fk: [-90, -90] } });
    const s = skeleton(p);
    const qa = skeleton(dragHandle(p, 'wristN', [s.wristN[0] + 20, s.wristN[1] + 15]));
    const ql = skeleton(dragHandle(p, 'ankleN', [s.ankleN[0] + 20, s.ankleN[1] + 15]));
    expect(cross(sub(qa.wristN, qa.shoulder), sub(qa.elbowN, qa.shoulder))).toBeLessThan(0);
    expect(cross(sub(ql.ankleN, ql.hip), sub(ql.kneeN, ql.hip))).toBeGreaterThan(0);
  });

  it('REQ-ANI-05: polso/caviglia fk: gli angoli restano vicini ai precedenti attraversando ±180°', () => {
    // Angoli a ridosso di ±180°: spostamenti piccoli in ogni direzione non devono produrre salti di 360°.
    const starts: [number, number][] = [
      [179.5, 175],
      [-179.5, -175],
      [175, 179.5],
      [-175, -179.5],
    ];
    for (const [a1, a2] of starts) {
      const p = base({ armF: { fk: [a1, a2] }, legF: { fk: [a1, a2] } });
      for (const [h, limb] of [
        ['wristF', 'armF'],
        ['ankleF', 'legF'],
      ] as const) {
        const e = handles(p)[h];
        for (let dx = -6; dx <= 6; dx += 2) {
          for (let dy = -6; dy <= 6; dy += 2) {
            const q = dragHandle(p, h, [e[0] + dx, e[1] + dy]);
            const a = p[limb];
            const b = q[limb];
            if (!('fk' in a) || !('fk' in b)) throw new Error('atteso fk');
            expect(Math.abs(b.fk[0] - a.fk[0])).toBeLessThan(90);
            expect(Math.abs(b.fk[1] - a.fk[1])).toBeLessThan(90);
          }
        }
      }
    }
  });

  it('REQ-ANI-05: estremità fk fuori portata: si ferma alla distanza massima lungo la direzione', () => {
    const p = base();
    const root = skeleton(p).shoulder;
    const q = dragHandle(p, 'wristF', [root[0] + 500, root[1]]);
    const s = skeleton(q);
    expect(dist(s.shoulder, s.wristF)).toBeLessThanOrEqual(RIG.upperArm + RIG.forearm);
    expect(dist(s.shoulder, s.wristF)).toBeGreaterThan(RIG.upperArm + RIG.forearm - 0.01);
    expect(angle(s.shoulder, s.wristF)).toBeCloseTo(0, 3);
  });
});

describe('dragHandle: gomito e ginocchio', () => {
  it('REQ-ANI-05: gomito/ginocchio fk cambia solo il primo angolo, verso `to`', () => {
    const p = base();
    const sh = skeleton(p).shoulder;
    const q = dragHandle(p, 'elbowF', [sh[0] + 10, sh[1] + 10]); // 45°
    const spec = q.armF;
    if (!('fk' in spec)) throw new Error('atteso fk');
    expect(spec.fk[0]).toBeCloseTo(45, 6);
    expect(spec.fk[1]).toBe(-100);
    expect({ ...q, armF: p.armF }).toEqual(p);
    const r = dragHandle(p, 'kneeF', [p.hip[0] - 10, p.hip[1]]); // 180°
    const leg = r.legF;
    if (!('fk' in leg)) throw new Error('atteso fk');
    expect(angDiff(leg.fk[0], 180)).toBeLessThan(1e-6);
    expect(leg.fk[1]).toBe(-95);
  });

  it('REQ-ANI-05: ginocchio ik: inverte bend se `to` sta dall’altra parte della linea anca-caviglia', () => {
    const p = base(); // legN ik [5,5], bend 1, anca [0,80]: il ginocchio sta a sinistra della linea (x<)
    const s = skeleton(p);
    const sideOf = (pt: Vec2): number => cross(sub(s.ankleN, p.hip), sub(pt, p.hip));
    const joint = s.kneeN;
    // punto dalla parte opposta rispetto al ginocchio attuale
    const opposite: Vec2 = [joint[0] + (sideOf(joint) > 0 ? -80 : 80), joint[1]];
    const q = dragHandle(p, 'kneeN', opposite);
    expect(q.legN).toEqual({ ik: [5, 5], bend: -1 });
    expect({ ...q, legN: p.legN }).toEqual(p);
    // e di nuovo: torna a +1
    expect(dragHandle(q, 'kneeN', joint).legN).toEqual({ ik: [5, 5], bend: 1 });
  });

  it('REQ-ANI-05: ginocchio ik: stesso lato → bend invariato (posa identica)', () => {
    const p = base();
    const k = skeleton(p).kneeN;
    const q = dragHandle(p, 'kneeN', [k[0] + (k[0] < 5 ? -10 : 10), k[1] + 5]);
    expect(q).toEqual(p);
  });

  it('REQ-ANI-05: gomito ik: inverte bend (−1 → 1) passando dall’altra parte', () => {
    const p = base();
    const s = skeleton(p);
    const sideOf = (pt: Vec2): number => cross(sub(s.wristN, s.shoulder), sub(pt, s.shoulder));
    const e = s.elbowN;
    const opposite: Vec2 = [e[0], e[1] + (sideOf(e) > 0 ? -90 : 90)];
    expect(sideOf(opposite) * sideOf(e)).toBeLessThan(0);
    const q = dragHandle(p, 'elbowN', opposite);
    expect(q.armN).toEqual({ ik: [25, 105], bend: 1, arc: 7 });
  });
});

describe('dragHandle: punta del piede', () => {
  it('REQ-ANI-05: toeN/toeF cambiano footN/footF, misurati dalla caviglia', () => {
    const p = base();
    const sN = skeleton(p).ankleN;
    const q = dragHandle(p, 'toeN', [sN[0], sN[1] + 9]); // 90°
    expect(q.footN).toBeCloseTo(90, 6);
    expect({ ...q, footN: p.footN }).toEqual(p);
    const sF = skeleton(p).ankleF;
    const r = dragHandle(p, 'toeF', [sF[0] - 9, sF[1]]);
    expect(angDiff(r.footF, 180)).toBeLessThan(1e-6);
    expect({ ...r, footF: p.footF }).toEqual(p);
  });
});

describe('dragHandle: lunghezze del rig', () => {
  const handleNames: Handle[] = [
    'hip',
    'shoulder',
    'head',
    'elbowN',
    'wristN',
    'elbowF',
    'wristF',
    'kneeN',
    'ankleN',
    'kneeF',
    'ankleF',
    'toeN',
    'toeF',
  ];

  it('REQ-ANI-05: dopo qualunque trascinamento le lunghezze di tutte le ossa restano quelle del rig', () => {
    const coord = fc.double({ min: -300, max: 300, noNaN: true });
    const mode = fc.boolean();
    return fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...handleNames),
        coord,
        coord,
        mode,
        mode,
        mode,
        mode,
        async (h, x, y, a, b, c, d) => {
          let p = base();
          const limbs: [LimbName, boolean][] = [
            ['armN', a],
            ['armF', b],
            ['legN', c],
            ['legF', d],
          ];
          for (const [limb, fk] of limbs) p = setLimbMode(p, limb, fk ? 'fk' : 'ik');
          const q = dragHandle(p, h, [x, y]);
          const s = skeleton(q);
          const tol = 1e-6;
          expect(Math.abs(dist(s.hip, s.shoulder) - RIG.torso)).toBeLessThan(tol);
          expect(Math.abs(dist(s.shoulder, s.headC) - (RIG.neck + RIG.headR))).toBeLessThan(tol);
          expect(Math.abs(dist(s.shoulder, s.elbowN) - RIG.upperArm)).toBeLessThan(tol);
          expect(Math.abs(dist(s.elbowN, s.wristN) - RIG.forearm)).toBeLessThan(tol);
          expect(Math.abs(dist(s.shoulder, s.elbowF) - RIG.upperArm)).toBeLessThan(tol);
          expect(Math.abs(dist(s.elbowF, s.wristF) - RIG.forearm)).toBeLessThan(tol);
          expect(Math.abs(dist(s.hip, s.kneeN) - RIG.thigh)).toBeLessThan(tol);
          expect(Math.abs(dist(s.kneeN, s.ankleN) - RIG.shin)).toBeLessThan(tol);
          expect(Math.abs(dist(s.hip, s.kneeF) - RIG.thigh)).toBeLessThan(tol);
          expect(Math.abs(dist(s.kneeF, s.ankleF) - RIG.shin)).toBeLessThan(tol);
          expect(Math.abs(dist(s.ankleN, s.toeN) - RIG.foot)).toBeLessThan(tol);
          expect(Math.abs(dist(s.ankleF, s.toeF) - RIG.foot)).toBeLessThan(tol);
        },
      ),
      { numRuns: 300 },
    );
  });

  it('REQ-ANI-05: dragHandle non modifica la posa di partenza', () => {
    const p = base();
    const copy = structuredClone(p);
    for (const h of handleNames) dragHandle(p, h, [10, 20]);
    expect(p).toEqual(copy);
  });
});

describe('setLimbMode', () => {
  const limbs: LimbName[] = ['armN', 'armF', 'legN', 'legF'];
  const ends = { armN: 'wristN', armF: 'wristF', legN: 'ankleN', legF: 'ankleF' } as const;
  const joints = { armN: 'elbowN', armF: 'elbowF', legN: 'kneeN', legF: 'kneeF' } as const;
  const close = (a: Vec2, b: Vec2): void => {
    expect(Math.abs(a[0] - b[0])).toBeLessThanOrEqual(0.01);
    expect(Math.abs(a[1] - b[1])).toBeLessThanOrEqual(0.01);
  };

  it('REQ-ANI-05: ik → fk conserva le posizioni di giunto ed estremità (± 0,01), per ogni arto', () => {
    const p = base({ armF: { ik: [-30, 55], bend: 1 }, legF: { ik: [-12, 8], bend: -1 } });
    for (const limb of limbs) {
      const q = setLimbMode(p, limb, 'ik');
      expect(q).toEqual(p);
      const f = setLimbMode(p, limb, 'fk');
      expect('fk' in f[limb]).toBe(true);
      close(handles(f)[ends[limb]], handles(p)[ends[limb]]);
      close(handles(f)[joints[limb]], handles(p)[joints[limb]]);
    }
  });

  it('REQ-ANI-05: fk → ik conserva le posizioni, ricavando il bend dal lato del giunto', () => {
    const p = base({ armN: { fk: [20, -30] }, legN: { fk: [-60, -100] } });
    for (const limb of limbs) {
      const q = setLimbMode(p, limb, 'ik');
      expect('ik' in q[limb]).toBe(true);
      close(handles(q)[ends[limb]], handles(p)[ends[limb]]);
      close(handles(q)[joints[limb]], handles(p)[joints[limb]]);
    }
    // bend esplicito: gomito sopra l'asse → il lato dipende dalla geometria, non dal default
    const a = setLimbMode(base({ armN: { fk: [-90, 0] } }), 'armN', 'ik').armN;
    const b = setLimbMode(base({ armN: { fk: [-90, -180] } }), 'armN', 'ik').armN;
    if (!('ik' in a) || !('ik' in b)) throw new Error('atteso ik');
    expect(a.bend).toBe(-b.bend);
  });

  it('REQ-ANI-05: arto teso (giunto sull’asse) → ik usa il bend predefinito (+1 gamba, −1 braccio)', () => {
    const p = base({ armN: { fk: [-90, -90] }, legN: { fk: [-90, -90] } });
    const arm = setLimbMode(p, 'armN', 'ik').armN;
    const leg = setLimbMode(p, 'legN', 'ik').legN;
    if (!('ik' in arm) || !('ik' in leg)) throw new Error('atteso ik');
    expect(arm.bend).toBe(-1);
    expect(leg.bend).toBe(1);
  });

  it('REQ-ANI-05: ik → fk → ik riporta lo stesso bersaglio e lo stesso bend', () => {
    const p = base({ legN: { ik: [18, 12], bend: -1 } });
    const back = setLimbMode(setLimbMode(p, 'legN', 'fk'), 'legN', 'ik').legN;
    if (!('ik' in back)) throw new Error('atteso ik');
    expect(back.bend).toBe(-1);
    close(back.ik, [18, 12]);
  });

  it('REQ-ANI-05: setClipLimbMode converte tutte le pose, così l’arto non mescola ik e fk', () => {
    const clip = setClipLimbMode(SAMPLE_CLIP, 'legN', 'fk');
    for (const pose of Object.values(clip.poses)) expect('fk' in pose.legN).toBe(true);
    expect(animationErrors(clip)).toEqual([]);
    // la geometria di ogni posa è conservata
    for (const [k, pose] of Object.entries(clip.poses)) {
      const a = handles(SAMPLE_CLIP.poses[k]!).ankleN;
      const b = handles(pose).ankleN;
      expect(Math.abs(a[0] - b[0])).toBeLessThanOrEqual(0.01);
      expect(Math.abs(a[1] - b[1])).toBeLessThanOrEqual(0.01);
    }
  });
});

describe('JSON', () => {
  it('REQ-ANI-05: toClipJson usa 2 spazi e arrotonda i numeri a 0,1', () => {
    const clip: AnimationClip = {
      ...SAMPLE_CLIP,
      poses: {
        ...SAMPLE_CLIP.poses,
        up: { ...SAMPLE_CLIP.poses['up']!, hip: [1.2345, -0.04], torso: 89.96, footN: 0.05 },
      },
    };
    const text = toClipJson(clip);
    expect(text).toContain('\n  "poses": {');
    const back = JSON.parse(text) as AnimationClip;
    expect(back.poses['up']!.hip).toEqual([1.2, 0]);
    expect(Object.is(back.poses['up']!.hip[1], -0)).toBe(false);
    expect(text).not.toContain('-0,');
    expect(back.poses['up']!.torso).toBe(90);
    expect(back.poses['up']!.footN).toBe(0.1);
    expect(back.poses['up']!.head).toBe(90);
  });

  it('REQ-ANI-05: hold è arrotondato a 0,01 e non raggiunge mai 1', () => {
    const clip: AnimationClip = {
      ...SAMPLE_CLIP,
      cycle: [
        { pose: 'up', hold: 0.15 },
        { pose: 'down', hold: 0.9999 },
      ],
    };
    const back = JSON.parse(toClipJson(clip)) as AnimationClip;
    expect(back.cycle[0]!.hold).toBe(0.15);
    expect(back.cycle[1]!.hold).toBe(0.99);
  });

  it('REQ-ANI-05: andata e ritorno parse(toJson(c)) ≈ c entro l’arrotondamento', () => {
    const clip = setClipLimbMode(SAMPLE_CLIP, 'armN', 'ik');
    const { clip: back, errors } = parseClipJson(toClipJson(clip));
    expect(errors).toEqual([]);
    expect(back).toBeDefined();
    expect(Object.keys(back!.poses)).toEqual(Object.keys(clip.poses));
    expect(back!.cycle.map((c) => c.pose)).toEqual(clip.cycle.map((c) => c.pose));
    expect(back!.repsPerCycle).toBe(clip.repsPerCycle);
    expect(back!.mat).toBe(clip.mat);
    expect(back!.focus).toEqual(clip.focus);
    for (const [k, p] of Object.entries(clip.poses)) {
      const q = back!.poses[k]!;
      expect(q.label).toBe(p.label);
      expect(Math.abs(q.torso - p.torso)).toBeLessThanOrEqual(0.05 + 1e-9);
      expect(Math.abs(q.hip[1] - p.hip[1])).toBeLessThanOrEqual(0.05 + 1e-9);
      const a = handles(p).wristN;
      const b = handles(q).wristN;
      expect(dist(a, b)).toBeLessThan(0.5);
    }
    clip.cycle.forEach((c, i) => {
      expect(Math.abs(back!.cycle[i]!.hold - c.hold)).toBeLessThanOrEqual(0.005 + 1e-9);
    });
  });

  it('REQ-ANI-05: la clip esportata è accettata da validateExercise e caricabile da poseAt', () => {
    const { clip, errors } = parseClipJson(toClipJson(SAMPLE_CLIP));
    expect(errors).toEqual([]);
    for (let i = 0; i < 20; i++) {
      const { pose } = poseAt(clip!, i / 20);
      expect(Number.isFinite(pose.hip[0])).toBe(true);
    }
  });

  it('REQ-ANI-05: JSON non valido → errore in italiano, nessuna clip', () => {
    const r = parseClipJson('{ non è json');
    expect(r.clip).toBeUndefined();
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toMatch(/^JSON non valido/);
    expect(parseClipJson('').errors[0]).toMatch(/^JSON non valido/);
  });

  it('REQ-ANI-05: JSON valido ma non una clip → errori in italiano', () => {
    for (const text of ['42', 'null', '[]', '"x"']) {
      const r = parseClipJson(text);
      expect(r.clip).toBeUndefined();
      expect(r.errors[0]).toMatch(/oggetto JSON/);
    }
    const empty = parseClipJson('{}');
    expect(empty.clip).toBeUndefined();
    expect(empty.errors.join('\n')).toMatch(/servono almeno 2 pose/);
    expect(empty.errors.join('\n')).toMatch(/il ciclo deve avere almeno 2 passi/);
    expect(empty.errors.join('\n')).toMatch(/repsPerCycle deve essere 1 oppure 2/);
  });

  it('REQ-ANI-05: errori specifici (posa inesistente nel ciclo, hold fuori range, ik/fk mescolati)', () => {
    const bad: AnimationClip = {
      ...SAMPLE_CLIP,
      cycle: [
        { pose: 'up', hold: 1 },
        { pose: 'boh', hold: 0 },
      ],
      poses: {
        ...SAMPLE_CLIP.poses,
        down: { ...SAMPLE_CLIP.poses['down']!, legN: { fk: [0, 0] } },
      },
    };
    const text = animationErrors(bad).join('\n');
    expect(text).toMatch(/hold deve essere un numero in \[0, 1\)/);
    expect(text).toMatch(/posa "boh" inesistente/);
    expect(text).toMatch(/legN mescola ik e fk/);
    expect(parseClipJson(JSON.stringify(bad)).clip).toBeUndefined();
  });

  it('REQ-ANI-05: la clip di prova è valida', () => {
    expect(animationErrors(SAMPLE_CLIP)).toEqual([]);
  });
});

describe('pose della clip', () => {
  it('REQ-ANI-05: addPose duplica la posa con un nome nuovo, senza toccare le altre', () => {
    const { clip, name } = addPose(SAMPLE_CLIP, 'up');
    expect(name).toBe('up-copia');
    expect(clip.poses[name]).toEqual({ ...SAMPLE_CLIP.poses['up'], label: 'In piedi (copia)' });
    expect(clip.poses['up']).toEqual(SAMPLE_CLIP.poses['up']);
    expect(addPose(clip, 'up').name).toBe('up-copia-2');
    expect(clip.cycle).toEqual(SAMPLE_CLIP.cycle);
  });

  it('REQ-ANI-05: renamePose aggiorna la chiave e il ciclo; nomi vuoti o doppi non fanno nulla', () => {
    const c = renamePose(SAMPLE_CLIP, 'down', 'giù');
    expect(Object.keys(c.poses)).toEqual(['up', 'giù']);
    expect(c.cycle.map((s) => s.pose)).toEqual(['up', 'giù']);
    expect(renamePose(SAMPLE_CLIP, 'down', '  ')).toBe(SAMPLE_CLIP);
    expect(renamePose(SAMPLE_CLIP, 'down', 'up')).toBe(SAMPLE_CLIP);
    expect(renamePose(SAMPLE_CLIP, 'nessuna', 'x')).toBe(SAMPLE_CLIP);
  });

  it('REQ-ANI-05: deletePose toglie la posa e i passi del ciclo che la usano', () => {
    const c = deletePose(SAMPLE_CLIP, 'down');
    expect(Object.keys(c.poses)).toEqual(['up']);
    expect(c.cycle).toEqual([{ pose: 'up', hold: 0.15 }]);
    expect(animationErrors(c).join('\n')).toMatch(/servono almeno 2 pose/);
  });
});
