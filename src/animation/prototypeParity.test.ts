import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import type { AnimationClip, Pose } from '../domain/model/types';
import { frameView } from './bounds';
import { RIG } from './rig';
import { poseAt, skeleton, type Skeleton } from './pose';

type Pt = readonly [number, number];
interface ProtoExercise {
  id: string;
  repsPerCycle: 1 | 2;
  mat: boolean;
  focus: string[];
  poses: Record<string, Pose>;
  cycle: { pose: string; hold: number }[];
}
interface Proto {
  RIG: Record<string, number>;
  EXERCISES: ProtoExercise[];
  skeleton: (p: Pose) => Record<string, Pt>;
  poseAt: (ex: ProtoExercise, u: number) => { pose: Pose; label: string };
  createRenderer: (svg: unknown) => { frameView: (ex: ProtoExercise) => void };
}

// Carica il prototipo in un contesto isolato, senza DOM (document è un finto minimo).
function loadPrototype(): Proto {
  const src = readFileSync(resolve(process.cwd(), 'prototypes/shared/figure.js'), 'utf8');
  const fakeEl = { setAttribute: () => undefined, appendChild: () => undefined };
  const sandbox = vm.createContext({
    Math,
    document: { createElementNS: () => ({ ...fakeEl }) },
  });
  return vm.runInContext(
    `${src}\n;({ RIG, EXERCISES, skeleton, poseAt, createRenderer });`,
    sandbox,
  ) as Proto;
}

const proto = loadPrototype();

const toClip = (ex: ProtoExercise): AnimationClip => ({
  poses: ex.poses,
  cycle: ex.cycle,
  repsPerCycle: ex.repsPerCycle,
  mat: ex.mat,
  focus: ex.focus,
});

function protoViewBox(ex: ProtoExercise): number[] {
  let viewBox = '';
  const svg = {
    appendChild: () => undefined,
    setAttribute: (k: string, v: string) => {
      if (k === 'viewBox') viewBox = v;
    },
  };
  proto.createRenderer(svg).frameView(ex);
  return viewBox.split(' ').map(Number);
}

describe('parità con il prototipo (REQ-ANI-01)', () => {
  it('REQ-ANI-01: il prototipo contiene le 6 clip attese', () => {
    expect(proto.EXERCISES.map((e) => e.id)).toEqual([
      'push-up',
      'squat',
      'leg-raise',
      'mountain-climber',
      'rest-stand',
      'rest-sit',
    ]);
  });

  it('REQ-ANI-01: RIG identico al prototipo', () => {
    expect({ ...proto.RIG }).toEqual({ ...RIG });
  });

  for (const ex of proto.EXERCISES) {
    const clip = toClip(ex);

    it(`REQ-ANI-01: scheletro di ${ex.id} coincide entro 0,01 per u = 0, 0.01, …, 0.99`, () => {
      let compared = 0;
      for (let i = 0; i < 100; i++) {
        const u = i / 100;
        const expected = proto.skeleton(proto.poseAt(ex, u).pose);
        const actual = skeleton(poseAt(clip, u).pose);
        const keys = Object.keys(expected);
        expect(keys.length).toBe(13);
        for (const k of keys) {
          const a = actual[k as keyof Skeleton];
          const e = expected[k]!;
          expect(Math.abs(a[0] - e[0]), `${ex.id} u=${u} ${k}.x`).toBeLessThanOrEqual(0.01);
          expect(Math.abs(a[1] - e[1]), `${ex.id} u=${u} ${k}.y`).toBeLessThanOrEqual(0.01);
          compared++;
        }
      }
      expect(compared).toBe(1300);
    });

    it(`REQ-ANI-01: etichetta di ${ex.id} coincide con il prototipo per u = 0, 0.01, …, 0.99`, () => {
      for (let i = 0; i < 100; i++) {
        const u = i / 100;
        expect(poseAt(clip, u).label, `${ex.id} u=${u}`).toBe(proto.poseAt(ex, u).label);
      }
    });

    it(`REQ-ANI-01: viewBox di ${ex.id} coincide entro 0,1 con frameView del prototipo`, () => {
      const [x, y, w, h] = protoViewBox(ex) as [number, number, number, number];
      const v = frameView(clip);
      expect(Math.abs(v.x - x)).toBeLessThanOrEqual(0.1);
      expect(Math.abs(v.y - y)).toBeLessThanOrEqual(0.1);
      expect(Math.abs(v.width - w)).toBeLessThanOrEqual(0.1);
      expect(Math.abs(v.height - h)).toBeLessThanOrEqual(0.1);
    });
  }
});

const ANCHORED_COUNT: Record<string, number> = {
  'push-up': 4,
  squat: 2,
  'leg-raise': 0,
  'mountain-climber': 2,
  'rest-stand': 4,
  'rest-sit': 2,
};
const LIMB_END = { armN: 'wristN', armF: 'wristF', legN: 'ankleN', legF: 'ankleF' } as const;
const LIMB_ROOT = { armN: 'shoulder', armF: 'shoulder', legN: 'hip', legF: 'hip' } as const;
const LIMB_REACH = { armN: 58, armF: 58, legN: 86, legF: 86 } as const;
/** Arti con bersaglio ik fuori portata in qualche istante: l'estremità scivola lungo il raggio. */
const OVERREACH: Record<string, string[]> = {
  'rest-stand': ['armN', 'armF'],
  'rest-sit': ['armN', 'armF'],
};

describe('ancoraggio (REQ-ANI-01)', () => {
  for (const ex of proto.EXERCISES) {
    const clip = toClip(ex);
    it(`REQ-ANI-01: in ${ex.id} le estremità ik con stesso bersaglio non si spostano più di 1 unità (se raggiungibile)`, () => {
      const poses = Object.values(clip.poses);
      let anchored = 0;
      for (const limb of Object.keys(LIMB_END) as (keyof typeof LIMB_END)[]) {
        const specs = poses.map((p) => p[limb]);
        const first = specs[0]!;
        if (!('ik' in first)) continue;
        const same = specs.every(
          (s) =>
            'ik' in s && s.ik[0] === first.ik[0] && s.ik[1] === first.ik[1] && (s.arc ?? 0) === 0,
        );
        if (!same) continue;
        anchored++;
        const key = LIMB_END[limb];
        const p0 = skeleton(poseAt(clip, 0).pose)[key];
        let maxDrift = 0;
        let maxReach = 0;
        for (let i = 0; i < 200; i++) {
          const s = skeleton(poseAt(clip, i / 200).pose);
          const p = s[key];
          const root = s[LIMB_ROOT[limb]];
          maxDrift = Math.max(maxDrift, Math.hypot(p[0] - p0[0], p[1] - p0[1]));
          maxReach = Math.max(maxReach, Math.hypot(first.ik[0] - root[0], first.ik[1] - root[1]));
        }
        if (OVERREACH[ex.id]?.includes(limb)) {
          // Eccezione nota: bersaglio fuori portata, l'estremità scivola lungo il raggio (vedi report).
          expect(maxReach, `${ex.id} ${limb} deve essere fuori portata`).toBeGreaterThan(
            LIMB_REACH[limb] - 1e-3,
          );
        } else {
          expect(maxDrift, `${ex.id} ${limb}`).toBeLessThanOrEqual(1);
        }
      }
      expect(anchored).toBe(ANCHORED_COUNT[ex.id]);
    });
  }

  // Scivolamento misurato (campione 200): rest-stand armN 2,61 e armF 2,98; rest-sit armN 1,74 e armF 1,89.
  // Il limite 3,5 lascia un margine di 0,5 sul massimo (2,98): il valore 3 era fragile (margine 0,02).
  // Decisione PM: clip di riposo non usate dall'app (nel riposo c'è il respiro guidato), scivolamento accettato.
  it('REQ-ANI-01: fuori portata lo scivolamento è contenuto (≤ 3,5 unità) nelle pose di riposo', () => {
    for (const [id, limbs] of Object.entries(OVERREACH)) {
      const ex = proto.EXERCISES.find((e) => e.id === id)!;
      const clip = toClip(ex);
      for (const limb of limbs as (keyof typeof LIMB_END)[]) {
        const key = LIMB_END[limb];
        const p0 = skeleton(poseAt(clip, 0).pose)[key];
        let maxDrift = 0;
        for (let i = 0; i < 200; i++) {
          const p = skeleton(poseAt(clip, i / 200).pose)[key];
          maxDrift = Math.max(maxDrift, Math.hypot(p[0] - p0[0], p[1] - p0[1]));
        }
        expect(maxDrift, `${id} ${limb}`).toBeLessThanOrEqual(3.5);
      }
    }
  });
});
