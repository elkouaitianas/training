import { describe, expect, it } from 'vitest';
import { frameView } from '../../animation/bounds';
import { poseAt, skeleton, type Skeleton } from '../../animation/pose';
import { RIG } from '../../animation/rig';
import { validateCatalog, validateExercise, validateWorkout } from '../../domain/model/validate';
import type { Level, Workout } from '../../domain/model/types';
import { adaptWorkout, resolveExercise } from '../../domain/levels';
import { suggest } from '../../domain/suggest';
import { CATALOG } from '..';
import type { AnimationClip } from '../../domain/model/types';
import { EXERCISES, exerciseById } from '.';
import { STANDING } from './poses';

// Copia di docs/CONTENT_PLAN.md v1.1 §2. Colonne: id, nome, nome parlato, s/rep, livello, tappetino.
// Per gli esercizi a tempo il piano non fissa s/rep: il valore è scelto in T-702 (affondo basso: 10).
type Row = [string, string, string, number, 'B' | 'I' | 'A', boolean];
const PLAN: Row[] = [
  ['flessioni', 'Flessioni', 'Flessioni', 2.5, 'I', false],
  [
    'flessioni-sulle-ginocchia',
    'Flessioni sulle ginocchia',
    'Flessioni sulle ginocchia',
    2.5,
    'B',
    true,
  ],
  ['flessioni-a-piramide', 'Flessioni a piramide (pike)', 'Flessioni a piramide', 3, 'I', false],
  ['superman', 'Superman', 'Supermèn', 3, 'B', true],
  ['squat', 'Squat', 'Scuòt', 2.5, 'B', false],
  ['affondi', 'Affondi', 'Affondi', 3, 'B', false],
  ['ponte-glutei', 'Ponte glutei', 'Ponte glutei', 2.5, 'B', true],
  ['ponte-su-una-gamba', 'Ponte su una gamba', 'Ponte su una gamba', 3, 'I', true],
  ['sollevamenti-sui-polpacci', 'Sollevamenti sui polpacci', 'Polpacci', 2, 'B', false],
  ['squat-con-salto', 'Squat con salto', 'Scuòt con salto', 3, 'A', false],
  [
    'flessioni-lente-in-discesa',
    'Flessioni lente in discesa',
    'Flessioni lente in discesa',
    7,
    'B',
    true,
  ],
  [
    'flessioni-in-avanti',
    'Flessioni in avanti (pseudo planche)',
    'Flessioni in avanti',
    3,
    'A',
    false,
  ],
  ['nuoto-da-proni', 'Nuoto da proni', 'Nuoto da proni', 1, 'I', true],
  ['plank-inverso', 'Plank inverso', 'Plènk inverso', 4, 'I', true],
  ['affondi-sul-posto', 'Affondi sul posto (split squat)', 'Affondi sul posto', 4, 'B', false],
  ['affondi-saltati', 'Affondi saltati', 'Affondi saltati', 2, 'A', false],
  ['squat-del-gambero', 'Squat del gambero', 'Scuòt del gambero', 4, 'A', true],
  ['stacco-su-una-gamba', 'Stacco su una gamba', 'Stacco su una gamba', 4, 'I', false],
  ['camminata-dei-talloni', 'Camminata dei talloni', 'Camminata dei talloni', 8, 'I', true],
  ['polpacci-su-una-gamba', 'Polpacci su una gamba', 'Polpacci su una gamba', 3, 'I', false],
  ['plank', 'Plank', 'Plènk', 4, 'B', true],
  ['crunch', 'Crunch', 'Crànch', 2, 'B', true],
  ['sollevamento-gambe', 'Sollevamento gambe', 'Sollevamento gambe', 3, 'I', true],
  ['dead-bug', 'Dead bug', 'Dèd bag', 3, 'B', true],
  ['barchetta', 'Barchetta (hollow hold)', 'Barchetta', 4, 'I', true],
  ['bicicletta', 'Bicicletta', 'Bicicletta', 2, 'I', true],
  ['skip-alto', 'Skip alto', 'Skip alto', 0.6, 'B', false],
  ['calciata-ai-glutei', 'Calciata ai glutei', 'Calciata ai glutei', 0.6, 'B', false],
  ['scalatore', 'Scalatore (mountain climber)', 'Scalatore', 0.9, 'I', true],
  ['burpee', 'Burpee', 'Bèrpi', 4, 'A', false],
  ['bruco', 'Bruco (inchworm)', 'Bruco', 5, 'I', false],
  ['gatto-e-mucca', 'Gatto e mucca', 'Gatto e mucca', 6, 'B', true],
  ['posizione-del-bambino', 'Posizione del bambino', 'Posizione del bambino', 5, 'B', true],
  ['cane-a-testa-in-giu', 'Cane a testa in giù', 'Cane a testa in giù', 5, 'B', true],
  ['cobra', 'Cobra', 'Cobra', 5, 'B', true],
  [
    'affondo-basso',
    'Affondo basso (allungamento anca, lati alternati)',
    'Affondo basso',
    10,
    'B',
    true,
  ],
  ['cerchi-con-le-braccia', 'Cerchi con le braccia', 'Cerchi con le braccia', 4, 'B', false],
  ['bird-dog', 'Bird dog', 'Bèrd dog', 4, 'B', true],
  ['plank-tocco-spalle', 'Plank con tocco spalle', 'Plènk con tocco spalle', 2, 'I', true],
  ['barchetta-raccolta', 'Barchetta raccolta', 'Barchetta raccolta', 4, 'B', true],
  ['v-up-raccolto', 'V-up raccolto', 'Vi àp raccolto', 3, 'I', true],
  ['v-up', 'V-up', 'Vi àp', 3, 'A', true],
  ['marcia-ginocchia-alte', 'Marcia a ginocchia alte', 'Marcia a ginocchia alte', 1, 'B', false],
  ['scalatore-a-passi', 'Scalatore a passi', 'Scalatore a passi', 2, 'B', true],
  ['burpee-a-passi', 'Burpee a passi', 'Bèrpi a passi', 6, 'I', false],
  ['mezza-spaccata', 'Mezza spaccata', 'Mezza spaccata', 10, 'B', true],
  ['guerriero-iii', 'Guerriero III', 'Guerriero tre', 10, 'A', false],
];
const LEVEL = { B: 'principiante', I: 'intermedio', A: 'avanzato' } as const;
const PER_SIDE = [
  'bird-dog',
  'plank-tocco-spalle',
  'mezza-spaccata',
  'guerriero-iii',
  'affondi',
  'ponte-su-una-gamba',
  'dead-bug',
  'bicicletta',
  'affondo-basso',
];
/** Clip a due ripetizioni per ciclo: lati, più le corse a gambe alterne (prototipo). */
const TWO_REPS = [
  ...PER_SIDE,
  'skip-alto',
  'calciata-ai-glutei',
  'scalatore',
  'nuoto-da-proni',
  'affondi-sul-posto',
  'affondi-saltati',
  'squat-del-gambero',
  'stacco-su-una-gamba',
  'polpacci-su-una-gamba',
];

type Point = keyof Skeleton;
const FEET: Point[] = ['ankleN', 'ankleF', 'toeN', 'toeF'];
const TOES: Point[] = ['toeN', 'toeF'];
const HANDS: Point[] = ['wristN', 'wristF'];
const KNEES: Point[] = ['kneeN', 'kneeF'];
const ELBOWS: Point[] = ['elbowN', 'elbowF'];

/**
 * Punti di appoggio fermi per tutto il ciclo e numero di coppie (passo, punto) a terra
 * controllate passo per passo. Il numero evita che il controllo passi a vuoto.
 */
const SUPPORT: Record<string, { fixed: Point[]; contacts: number }> = {
  flessioni: { fixed: [...HANDS, ...TOES], contacts: 8 },
  'flessioni-sulle-ginocchia': { fixed: [...HANDS, ...KNEES], contacts: 8 },
  'flessioni-a-piramide': { fixed: [...HANDS, ...TOES], contacts: 8 },
  superman: { fixed: [], contacts: 0 },
  squat: { fixed: FEET, contacts: 8 },
  affondi: { fixed: [], contacts: 8 },
  'ponte-glutei': { fixed: [...ELBOWS, ...HANDS, ...FEET], contacts: 16 },
  'ponte-su-una-gamba': { fixed: [...ELBOWS, ...HANDS], contacts: 24 },
  'sollevamenti-sui-polpacci': { fixed: TOES, contacts: 4 },
  'squat-con-salto': { fixed: [], contacts: 8 },
  'flessioni-lente-in-discesa': { fixed: [...HANDS, ...TOES], contacts: 32 },
  'flessioni-in-avanti': { fixed: [...HANDS, ...TOES], contacts: 8 },
  'nuoto-da-proni': { fixed: [], contacts: 0 },
  'plank-inverso': { fixed: [...HANDS, 'ankleN', 'ankleF'], contacts: 8 },
  'affondi-sul-posto': { fixed: [], contacts: 28 },
  'affondi-saltati': { fixed: [], contacts: 12 },
  'squat-del-gambero': { fixed: [], contacts: 8 },
  'stacco-su-una-gamba': { fixed: [], contacts: 16 },
  'camminata-dei-talloni': { fixed: [...HANDS, ...ELBOWS], contacts: 80 },
  'polpacci-su-una-gamba': { fixed: [], contacts: 12 },
  plank: { fixed: [...ELBOWS, ...HANDS, ...TOES], contacts: 12 },
  crunch: { fixed: FEET, contacts: 8 },
  'sollevamento-gambe': { fixed: [...ELBOWS, ...HANDS], contacts: 8 },
  'dead-bug': { fixed: [], contacts: 0 },
  barchetta: { fixed: [], contacts: 0 },
  bicicletta: { fixed: [], contacts: 0 },
  'skip-alto': { fixed: [], contacts: 8 },
  'calciata-ai-glutei': { fixed: [], contacts: 8 },
  scalatore: { fixed: HANDS, contacts: 4 },
  burpee: { fixed: [], contacts: 12 },
  bruco: { fixed: TOES, contacts: 16 },
  'gatto-e-mucca': { fixed: [...HANDS, ...KNEES, ...FEET], contacts: 16 },
  'posizione-del-bambino': { fixed: [...HANDS, ...KNEES, ...FEET], contacts: 16 },
  'cane-a-testa-in-giu': { fixed: [...HANDS, ...TOES], contacts: 8 },
  cobra: { fixed: [...HANDS, 'toeN', 'kneeF', 'ankleF', 'toeF'], contacts: 12 },
  'affondo-basso': { fixed: [], contacts: 84 },
  'cerchi-con-le-braccia': { fixed: FEET, contacts: 8 },
  'bird-dog': { fixed: [], contacts: 16 },
  'plank-tocco-spalle': { fixed: TOES, contacts: 12 },
  'barchetta-raccolta': { fixed: [], contacts: 0 },
  'v-up-raccolto': { fixed: [], contacts: 0 },
  'v-up': { fixed: [], contacts: 0 },
  'marcia-ginocchia-alte': { fixed: [], contacts: 8 },
  'scalatore-a-passi': { fixed: HANDS, contacts: 12 },
  'burpee-a-passi': { fixed: [], contacts: 36 },
  'mezza-spaccata': { fixed: [], contacts: 72 },
  'guerriero-iii': { fixed: [], contacts: 16 },
};

const clipOf = (id: string): AnimationClip => exerciseById(id)!.animation;
/** 600 campioni del ciclo (≥ 60) più l'istante di ogni posa. */
const phases = (clip: AnimationClip): number[] => [
  ...Array.from({ length: 600 }, (_, i) => i / 600),
  ...clip.cycle.map((_, i) => i / clip.cycle.length),
];
const at = (clip: AnimationClip, u: number): Skeleton => skeleton(poseAt(clip, u).pose);
const dist = (a: readonly [number, number], b: readonly [number, number]): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1]);

const LIMB_OF: Partial<Record<Point, 'armN' | 'armF' | 'legN' | 'legF'>> = {
  elbowN: 'armN',
  wristN: 'armN',
  elbowF: 'armF',
  wristF: 'armF',
  kneeN: 'legN',
  ankleN: 'legN',
  toeN: 'legN',
  kneeF: 'legF',
  ankleF: 'legF',
  toeF: 'legF',
};
/** Angolo al gomito in gradi: 180 = braccio teso. */
function elbowAngle(
  shoulder: readonly [number, number],
  elbow: readonly [number, number],
  wrist: readonly [number, number],
): number {
  const cos =
    ((shoulder[0] - elbow[0]) * (wrist[0] - elbow[0]) +
      (shoulder[1] - elbow[1]) * (wrist[1] - elbow[1])) /
    (dist(shoulder, elbow) * dist(wrist, elbow));
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

/** Un punto è a terra quando la sua quota non supera questo valore (metà spessore del tratto). */
const GROUND = 8;

/**
 * Appoggio per passo: un punto a terra nella posa iniziale e finale del passo resta fermo.
 * Un arto con `arc` compie un passo (si stacca da terra): è controllato a parte.
 * La deriva si misura dall'inizio dell'appoggio, anche su più passi consecutivi.
 */
function supportRuns(clip: AnimationClip): { contacts: number; drift: number; worst: string } {
  const n = clip.cycle.length;
  let contacts = 0;
  let drift = 0;
  let worst = '';
  for (const point of Object.keys(LIMB_OF) as Point[]) {
    const limb = LIMB_OF[point]!;
    let ref: readonly [number, number] | null = null;
    for (let k = 0; k < 2 * n; k++) {
      const i = k % n;
      const a = clip.poses[clip.cycle[i]!.pose]!;
      const b = clip.poses[clip.cycle[(i + 1) % n]!.pose]!;
      const [from, to] = [a[limb], b[limb]];
      const step =
        'ik' in from && 'ik' in to && dist(from.ik, to.ik) > 0 && Boolean(from.arc || to.arc);
      // La caviglia ruota attorno alla punta quando il tallone si alza: allora appoggia la punta.
      const heel =
        (point === 'ankleN' && a.footN !== b.footN) || (point === 'ankleF' && a.footF !== b.footF);
      if (step || heel || skeleton(a)[point][1] > GROUND || skeleton(b)[point][1] > GROUND) {
        ref = null;
        continue;
      }
      if (k < n) contacts++;
      ref ??= skeleton(a)[point];
      for (let j = 0; j <= 60; j++) {
        const d = dist(ref, j === 60 ? skeleton(b)[point] : at(clip, (i + j / 60) / n)[point]);
        if (d > drift) {
          drift = d;
          worst = `${point}, passo ${i + 1}`;
        }
      }
    }
  }
  return { contacts, drift, worst };
}

describe('catalogo (REQ-EX-01…05)', () => {
  it('REQ-EX-04, REQ-EX-05: gli esercizi (con i nomi parlati) coincidono con il piano, in ordine', () => {
    const actual = EXERCISES.map((e) => [
      e.id,
      e.name,
      e.spokenName,
      e.secondsPerRep,
      e.level,
      e.equipment,
    ]);
    const expected = PLAN.map(([id, name, spoken, spr, level, mat]) => [
      id,
      name,
      spoken,
      spr,
      LEVEL[level],
      mat ? 'tappetino' : 'nessuna',
    ]);
    expect(actual).toEqual(expected);
    expect(EXERCISES).toHaveLength(PLAN.length);
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(PLAN.length);
  });

  it('REQ-EX-01: ogni esercizio supera validate senza errori', () => {
    for (const ex of EXERCISES) expect(validateExercise(ex), ex.id).toEqual([]);
    expect(validateCatalog(Object.fromEntries(EXERCISES.map((e) => [e.id, e])))).toEqual([]);
  });

  it('REQ-EX-01: exerciseById trova ogni esercizio e rifiuta un id sconosciuto', () => {
    for (const ex of EXERCISES) expect(exerciseById(ex.id)).toBe(ex);
    expect(exerciseById('inesistente')).toBeUndefined();
  });

  it('REQ-EX-02: il tappetino della clip segue l’attrezzatura (flessioni: come il prototipo)', () => {
    for (const ex of EXERCISES) {
      const mat = ex.equipment === 'tappetino' || ex.id === 'flessioni';
      expect(ex.animation.mat, ex.id).toBe(mat);
    }
  });

  it('REQ-EX-01: le varianti facilitate del piano sono nelle istruzioni', () => {
    const expected = [
      'barchetta',
      'burpee',
      'flessioni-a-piramide',
      'scalatore',
      'sollevamento-gambe',
      'squat-con-salto',
    ];
    const actual = EXERCISES.filter((e) =>
      e.instructions.some((t) => t.startsWith('Variante facilitata:')),
    ).map((e) => e.id);
    expect(actual.sort()).toEqual(expected);
  });

  it('REQ-LEV-02: sono collegate solo le scale previste, nei due versi', () => {
    const links = EXERCISES.flatMap((e) => [
      ...(e.easierId === undefined ? [] : [`${e.id} easier ${e.easierId}`]),
      ...(e.harderId === undefined ? [] : [`${e.id} harder ${e.harderId}`]),
    ]);
    // Le due PR arrivano separatamente. PLAN verifica anche la presenza di ogni gruppo.
    const forza = exerciseById('flessioni-lente-in-discesa')
      ? [
          'flessioni-sulle-ginocchia harder flessioni-lente-in-discesa',
          'flessioni-lente-in-discesa easier flessioni-sulle-ginocchia',
          'flessioni-lente-in-discesa harder flessioni',
          'flessioni easier flessioni-lente-in-discesa',
          'flessioni harder flessioni-in-avanti',
          'flessioni-in-avanti easier flessioni',
          'superman harder nuoto-da-proni',
          'nuoto-da-proni easier superman',
          'squat harder squat-del-gambero',
          'squat-del-gambero easier squat',
          'squat-del-gambero harder squat-con-salto',
          'squat-con-salto easier squat-del-gambero',
          'affondi-sul-posto harder affondi',
          'affondi easier affondi-sul-posto',
          'affondi harder affondi-saltati',
          'affondi-saltati easier affondi',
          'ponte-glutei harder camminata-dei-talloni',
          'camminata-dei-talloni easier ponte-glutei',
          'camminata-dei-talloni harder ponte-su-una-gamba',
          'ponte-su-una-gamba easier camminata-dei-talloni',
          'sollevamenti-sui-polpacci harder polpacci-su-una-gamba',
          'polpacci-su-una-gamba easier sollevamenti-sui-polpacci',
        ]
      : [
          'flessioni easier flessioni-sulle-ginocchia',
          'flessioni-sulle-ginocchia harder flessioni',
          'ponte-glutei harder ponte-su-una-gamba',
          'ponte-su-una-gamba easier ponte-glutei',
          'squat harder squat-con-salto',
          'squat-con-salto easier squat',
        ];
    const altri = exerciseById('bird-dog')
      ? [
          'plank harder plank-tocco-spalle',
          'plank-tocco-spalle easier plank',
          'barchetta-raccolta harder barchetta',
          'barchetta easier barchetta-raccolta',
          'crunch harder v-up-raccolto',
          'v-up-raccolto easier crunch',
          'v-up-raccolto harder v-up',
          'v-up easier v-up-raccolto',
          'marcia-ginocchia-alte harder skip-alto',
          'skip-alto easier marcia-ginocchia-alte',
          'scalatore-a-passi harder scalatore',
          'scalatore easier scalatore-a-passi',
          'burpee-a-passi harder burpee',
          'burpee easier burpee-a-passi',
        ]
      : [];
    const expected = [...forza, ...altri];
    expect(links.sort()).toEqual(expected.sort());
  });

  it('REQ-LEV-01: le misure obbligate seguono il piano', () => {
    const measured = EXERCISES.filter((e) => e.measure !== undefined);
    expect(measured.map((e) => [e.id, e.measure])).toEqual([
      ['flessioni-lente-in-discesa', 'reps'],
      ['flessioni-in-avanti', 'reps'],
      ['nuoto-da-proni', 'time'],
      ['plank-inverso', 'time'],
      ['affondi-sul-posto', 'reps'],
      ['affondi-saltati', 'reps'],
      ['squat-del-gambero', 'reps'],
      ['stacco-su-una-gamba', 'reps'],
      ['camminata-dei-talloni', 'reps'],
      ['polpacci-su-una-gamba', 'reps'],
      ['plank', 'time'],
      ['barchetta', 'time'],
      ['bird-dog', 'reps'],
      ['plank-tocco-spalle', 'reps'],
      ['barchetta-raccolta', 'time'],
      ['v-up-raccolto', 'reps'],
      ['v-up', 'reps'],
      ['marcia-ginocchia-alte', 'time'],
      ['scalatore-a-passi', 'time'],
      ['burpee-a-passi', 'reps'],
      ['mezza-spaccata', 'time'],
      ['guerriero-iii', 'time'],
    ]);
  });
});

describe('clip (REQ-ANI-01, REQ-EX-03)', () => {
  it('REQ-ANI-01: repsPerCycle è 2 solo per i movimenti alternati', () => {
    const two = EXERCISES.filter((e) => e.animation.repsPerCycle === 2).map((e) => e.id);
    expect(two.sort()).toEqual([...TWO_REPS, 'marcia-ginocchia-alte', 'scalatore-a-passi'].sort());
  });

  it('REQ-EX-03: gli esercizi per lato iniziano dal lato destro e poi cambiano', () => {
    const order = (id: string) => clipOf(id).cycle.map((c) => c.pose);
    expect(order('affondi')).toEqual(['stand', 'backN', 'stand', 'backF']);
    expect(order('ponte-su-una-gamba')).toEqual(['down', 'rightUp', 'down', 'leftUp']);
    expect(order('dead-bug')).toEqual(['centre', 'rightLeg', 'centre', 'leftLeg']);
    expect(order('bicicletta')).toEqual(['rightIn', 'midToLeft', 'leftIn', 'midToRight']);
    // Lato destro = arto vicino (N): la figura guarda verso destra.
    const stand = at(clipOf('affondi'), 0);
    const back = at(clipOf('affondi'), 0.25);
    expect(back.ankleN[0]).toBeLessThan(stand.ankleN[0] - 40);
    expect(back.ankleF[0]).toBeCloseTo(stand.ankleF[0], 0);
    const bridge = at(clipOf('ponte-su-una-gamba'), 0.25);
    expect(bridge.ankleF[1]).toBeGreaterThan(40);
    expect(bridge.ankleN[1]).toBeLessThanOrEqual(GROUND);
    expect(at(clipOf('dead-bug'), 0.25).ankleN[0]).toBeGreaterThan(70);
    const bike = at(clipOf('bicicletta'), 0);
    expect(bike.kneeN[0]).toBeLessThan(bike.kneeF[0]);
  });

  it('REQ-EX-03: affondo basso, 10 s per lato con cambio visibile (D-060)', () => {
    const ex = exerciseById('affondo-basso')!;
    expect(ex.secondsPerRep).toBe(10);
    expect(ex.animation.repsPerCycle).toBe(2);
    // Ciclo di 20 s. Ogni lato: 6 s di tenuta, poi 4 s di cambio. Il secondo lato inizia a 10 s.
    for (let t = 0; t <= 6; t++) {
      const right = at(ex.animation, t / 20);
      expect(right.ankleF[0], `t=${t}`).toBeGreaterThan(right.hip[0] + 30);
      expect(right.kneeN[1], `t=${t}`).toBeLessThanOrEqual(GROUND);
      const left = at(ex.animation, (t + 10) / 20);
      expect(left.ankleN[0], `t=${t + 10}`).toBeGreaterThan(left.hip[0] + 30);
      expect(left.kneeF[1], `t=${t + 10}`).toBeLessThanOrEqual(GROUND);
    }
    // A 8 s le due ginocchia sono a terra: il cambio di lato è visibile.
    const change = at(ex.animation, 8 / 20);
    expect(change.ankleN[0]).toBeLessThan(change.hip[0]);
    expect(change.ankleF[0]).toBeLessThan(change.hip[0]);
    expect(poseAt(ex.animation, 0).label).toBe('Lato destro');
    expect(poseAt(ex.animation, 8 / 20).label).toBe('Cambia lato');
    expect(poseAt(ex.animation, 0.5).label).toBe('Lato sinistro');
  });

  it('REQ-EX-03: ogni clip mostra un movimento, anche le tenute (respiro)', () => {
    for (const ex of EXERCISES) {
      const start = at(ex.animation, 0);
      let moved = 0;
      for (const u of phases(ex.animation)) {
        const s = at(ex.animation, u);
        for (const k of Object.keys(s) as Point[]) moved = Math.max(moved, dist(s[k], start[k]));
      }
      expect(moved, ex.id).toBeGreaterThan(2);
    }
  });

  it('REQ-EX-03: bicicletta, le gambe restano distinte per tutto il ciclo', () => {
    const clip = clipOf('bicicletta');
    for (const u of phases(clip)) {
      const s = at(clip, u);
      expect(dist(s.ankleN, s.ankleF), `u=${u}`).toBeGreaterThan(15);
    }
  });

  it('REQ-EX-03: cerchi con le braccia, il gomito resta dritto', () => {
    const clip = clipOf('cerchi-con-le-braccia');
    for (const u of phases(clip)) {
      const s = at(clip, u);
      expect(dist(s.shoulder, s.wristN), `u=${u}`).toBeCloseTo(RIG.upperArm + RIG.forearm, 6);
      expect(dist(s.shoulder, s.wristF), `u=${u}`).toBeCloseTo(RIG.upperArm + RIG.forearm, 6);
    }
  });

  it('REQ-EX-03: posizione del bambino, la fronte è a terra', () => {
    const clip = clipOf('posizione-del-bambino');
    for (const u of phases(clip)) {
      expect(at(clip, u).headC[1], `u=${u}`).toBeLessThanOrEqual(RIG.headR + 2);
    }
  });

  it('REQ-EX-03: cane a testa in giù, la testa è in linea con il busto', () => {
    const clip = clipOf('cane-a-testa-in-giu');
    for (const u of phases(clip)) {
      const { pose } = poseAt(clip, u);
      expect(Math.abs(pose.head - pose.torso), `u=${u}`).toBeLessThanOrEqual(10);
    }
  });

  it.each([
    ['gatto-e-mucca', 160],
    ['cane-a-testa-in-giu', 150],
  ] as const)('REQ-EX-03: %s, le braccia restano tese', (id, minAngle) => {
    const clip = clipOf(id);
    for (const u of phases(clip)) {
      const s = at(clip, u);
      for (const [elbow, wrist] of [
        [s.elbowN, s.wristN],
        [s.elbowF, s.wristF],
      ] as const) {
        expect(elbowAngle(s.shoulder, elbow, wrist), `u=${u}`).toBeGreaterThanOrEqual(minAngle);
      }
    }
  });

  // Corsa sul posto: in ogni campione almeno un piede è a terra, sotto il bacino.
  it.each(['skip-alto', 'calciata-ai-glutei'])(
    'REQ-ANI-01: %s, il piede di appoggio è a terra e fermo',
    (id) => {
      const clip = clipOf(id);
      const stand = skeleton(STANDING);
      for (const u of phases(clip)) {
        const s = at(clip, u);
        const grounded = TOES.filter((toe) => Math.abs(s[toe][1] - stand[toe][1]) <= 0.5);
        expect(grounded.length, `u=${u}`).toBeGreaterThan(0);
        for (const toe of grounded) {
          expect(Math.abs(s[toe][0] - stand[toe][0]), `${toe} u=${u}`).toBeLessThanOrEqual(1);
        }
      }
    },
  );

  it.each([
    ['skip-alto', 'kneeN', 'kneeF'],
    ['calciata-ai-glutei', 'heelN', 'heelF'],
  ] as const)('REQ-EX-03: %s, in ogni posa chiave l’appoggio è giusto', (id, liftN, liftF) => {
    const clip = clipOf(id);
    const down = (name: string) =>
      TOES.filter((toe) => skeleton(clip.poses[name]!)[toe][1] <= skeleton(STANDING)[toe][1] + 0.5);
    expect(down(liftN)).toEqual(['toeF']);
    expect(down(liftF)).toEqual(['toeN']);
    expect(down('switch')).toEqual(['toeN', 'toeF']);
  });

  it('REQ-ANI-01: ogni esercizio ha la sua riga di appoggi', () => {
    expect(Object.keys(SUPPORT).sort()).toEqual(EXERCISES.map((e) => e.id).sort());
  });

  describe.each(EXERCISES.map((e) => e.id))('%s', (id) => {
    const clip = clipOf(id);

    it('REQ-ANI-01: gli appoggi fissi si spostano ≤ 1 unità in ogni campione', () => {
      const start = at(clip, 0);
      for (const u of phases(clip)) {
        const s = at(clip, u);
        for (const point of SUPPORT[id]!.fixed) {
          expect(dist(s[point], start[point]), `${point} u=${u}`).toBeLessThanOrEqual(1);
        }
      }
    });

    it('REQ-ANI-01: i punti a terra di ogni passo si spostano ≤ 1 unità', () => {
      const { contacts, drift, worst } = supportRuns(clip);
      expect(drift, worst).toBeLessThanOrEqual(1);
      expect(contacts).toBe(SUPPORT[id]!.contacts);
    });

    it('REQ-ANI-01: un arto con arc si stacca da terra a metà del passo', () => {
      const n = clip.cycle.length;
      clip.cycle.forEach((c, i) => {
        const a = clip.poses[c.pose]!;
        const b = clip.poses[clip.cycle[(i + 1) % n]!.pose]!;
        for (const [limb, end] of [
          ['legN', 'ankleN'],
          ['legF', 'ankleF'],
          ['armN', 'wristN'],
          ['armF', 'wristF'],
        ] as const) {
          const [from, to] = [a[limb], b[limb]];
          if (!('ik' in from) || !('ik' in to) || dist(from.ik, to.ik) === 0) continue;
          if (!from.arc && !to.arc) continue;
          // Con `moves` l'arto si alza nel suo tratto, non a metà del passo: conta il punto più alto.
          const times = c.moves?.[limb] ? Array.from({ length: 101 }, (_, j) => j / 101) : [0.5];
          const top = Math.max(
            ...times.map((t) => at(clip, (i + c.hold + (1 - c.hold) * t) / n)[end][1]),
          );
          const line = (skeleton(a)[end][1] + skeleton(b)[end][1]) / 2;
          expect(top, `${limb} passo ${i + 1}`).toBeGreaterThan(line + 4);
        }
      });
    });

    // Il limite 3 accetta la gamba lontana del push-up del prototipo (2,6). Lo scivolamento
    // degli appoggi resta comunque ≤ 1 (test sopra).
    it('REQ-ANI-01: nessun bersaglio ik è fuori portata (scarto ≤ 3 unità)', () => {
      const ENDS = { armN: 'wristN', armF: 'wristF', legN: 'ankleN', legF: 'ankleF' } as const;
      for (const [name, pose] of Object.entries(clip.poses)) {
        const s = skeleton(pose);
        for (const [limb, end] of Object.entries(ENDS)) {
          const spec = pose[limb as keyof typeof ENDS];
          if ('ik' in spec) expect(dist(s[end], spec.ik), `${name} ${limb}`).toBeLessThanOrEqual(3);
        }
      }
    });

    it('REQ-EX-03: la figura sta dentro frameView e non scende sotto il suolo', () => {
      const v = frameView(clip);
      for (const u of phases(clip)) {
        const s = at(clip, u);
        for (const k of Object.keys(s) as Point[]) {
          const [x, y] = s[k];
          const pad = k === 'headC' ? RIG.headR : 5;
          expect(x - pad, `${k} u=${u} sinistra`).toBeGreaterThanOrEqual(v.x);
          expect(x + pad, `${k} u=${u} destra`).toBeLessThanOrEqual(v.x + v.width);
          expect(-y - pad, `${k} u=${u} alto`).toBeGreaterThanOrEqual(v.y);
          expect(-y + pad, `${k} u=${u} basso`).toBeLessThanOrEqual(v.y + v.height);
          expect(y, `${k} u=${u} suolo`).toBeGreaterThanOrEqual(k === 'headC' ? 6 : -1);
        }
      }
    });
  });
});

describe('REQ-LEV-01, REQ-SUG-01: i 12 workout reali', () => {
  const { exercises, workouts } = CATALOG;
  const LEVELS: Level[] = ['principiante', 'intermedio', 'avanzato'];
  const at = (level: Level): Workout[] =>
    workouts.map((w) => adaptWorkout(w, { level, chosen: [] }, exercises));

  it.each(LEVELS)('REQ-LEV-01: al livello %s sono tutti validi', (level) => {
    const adapted = at(level);
    expect(adapted).toHaveLength(12);
    for (const w of adapted) expect(validateWorkout(w, exercises), w.id).toEqual([]);
  });

  it.each(LEVELS)('REQ-SUG-01: suggest funziona al livello %s', (level) => {
    for (const minutes of [10, 15, 20, 25, 30]) {
      const s = suggest(minutes, at(level), exercises);
      expect(s?.withinTolerance, `${minutes} min`).toBe(true);
      expect(validateWorkout(s!.workout, exercises)).toEqual([]);
    }
  });

  it('REQ-LEV-01: le tre scale reali per livello', () => {
    const of = (id: string) =>
      LEVELS.map((level) => resolveExercise(id, { level, chosen: [] }, exercises));
    expect(of('flessioni')).toEqual([
      'flessioni-lente-in-discesa',
      'flessioni',
      'flessioni-in-avanti',
    ]);
    expect(of('squat')).toEqual(['squat', 'squat', 'squat-del-gambero']);
    expect(of('ponte-glutei')).toEqual([
      'ponte-glutei',
      'camminata-dei-talloni',
      'camminata-dei-talloni',
    ]);
  });
});

describe('T-911: alternanza, appoggi e ritmo', () => {
  it('ogni clip si richiude senza salti fra l’ultimo fotogramma e il primo', () => {
    for (const { id, animation } of EXERCISES) {
      const start = at(animation, 0),
        end = at(animation, 1 - 1e-6);
      for (const point of Object.keys(start) as Point[]) {
        expect(dist(start[point], end[point]), id + ' ' + point).toBeLessThan(0.01);
      }
    }
  });

  it.each(['marcia-ginocchia-alte', 'scalatore-a-passi', 'burpee-a-passi'])(
    '%s non ha fase di volo',
    (id) => {
      const clip = clipOf(id);
      for (const u of phases(clip)) {
        const s = at(clip, u);
        expect(Math.min(s.toeN[1], s.toeF[1]), 'fase ' + u).toBeLessThanOrEqual(GROUND);
      }
    },
  );
  it('bird dog: gamba e braccio opposti, prima la gamba destra', () => {
    const clip = clipOf('bird-dog');
    const r = at(clip, 0.25),
      l = at(clip, 0.75);
    expect(r.ankleN[1]).toBeGreaterThan(45);
    expect(r.wristF[1]).toBeGreaterThan(50);
    expect(l.ankleF[1]).toBeGreaterThan(45);
    expect(l.wristN[1]).toBeGreaterThan(50);
  });
  it('plank: una mano alla spalla e una a terra', () => {
    const clip = clipOf('plank-tocco-spalle');
    const r = at(clip, 0.25),
      l = at(clip, 0.75);
    expect(dist(r.wristN, r.shoulder)).toBeLessThan(6);
    expect(r.wristF[1]).toBeLessThan(GROUND);
    expect(dist(l.wristF, l.shoulder)).toBeLessThan(6);
    expect(l.wristN[1]).toBeLessThan(GROUND);
  });
  it('tenute di mobilità: cambio di lato ogni dieci secondi', () => {
    const split = clipOf('mezza-spaccata'),
      balance = clipOf('guerriero-iii');
    for (const clip of [split, balance]) expect(clip.repsPerCycle).toBe(2);
    expect(at(split, 0.15).ankleN[0]).toBeGreaterThan(35);
    expect(at(split, 0.65).ankleF[0]).toBeGreaterThan(35);
    expect(at(balance, 0).ankleF[1]).toBeGreaterThan(80);
    expect(at(balance, 0.5).ankleN[1]).toBeGreaterThan(80);
  });
});

describe('T-916: burpee, bruco, gatto e mucca', () => {
  const N = 600;
  const frames = (id: string): Skeleton[] =>
    Array.from({ length: N }, (_, i) => at(clipOf(id), i / N));
  /** Spostamento massimo di un punto fra campioni vicini, compresa la chiusura del ciclo. */
  const maxStep = (s: Skeleton[], k: Point): number =>
    Math.max(...s.map((f, i) => dist(f[k], s[(i + 1) % N]![k])));

  it.each([
    ['burpee', 4],
    ['bruco', 3],
    ['gatto-e-mucca', 0.5],
  ] as const)('REQ-ANI-01: %s, gomiti e mani senza scatti (600 campioni)', (id, limit) => {
    const s = frames(id);
    for (const k of [...ELBOWS, ...HANDS]) expect(maxStep(s, k), k).toBeLessThanOrEqual(limit);
  });

  // La linea di terra ha centro SVG 6 e spessore 2: il bordo alto è a quota -5.
  it.each(['burpee', 'bruco', 'gatto-e-mucca'])(
    'REQ-ANI-02: %s, nessuna capsula entra nella linea di terra',
    (id) => {
      const radius: Partial<Record<Point, number>> = {
        hip: 9.6,
        shoulder: 11,
        elbowN: 5,
        elbowF: 5,
        wristN: 4.2,
        wristF: 4.2,
        kneeN: 6.6,
        kneeF: 6.6,
        ankleN: 4.4,
        ankleF: 4.4,
        toeN: 4,
        toeF: 4,
      };
      for (const [i, s] of frames(id).entries()) {
        for (const [k, r] of Object.entries(radius)) {
          expect(s[k as Point][1] - r, `${k} campione ${i}`).toBeGreaterThanOrEqual(-5);
        }
      }
    },
  );

  it('REQ-EX-01: burpee, nel salto e nel rientro i polsi girano davanti alle spalle', () => {
    const s = frames('burpee').slice((N * 4) / 6);
    for (const [wrist, side] of [
      ['wristN', 'N'],
      ['wristF', 'F'],
    ] as const) {
      let level = 0;
      for (const f of s) {
        // Braccio mai chiuso: la corda spalla–polso resta lunga.
        expect(dist(f.shoulder, f[wrist]), side).toBeGreaterThanOrEqual(30);
        if (Math.abs(f[wrist][1] - f.shoulder[1]) < 5) {
          expect(f[wrist][0] - f.shoulder[0], side).toBeGreaterThan(30);
          level++;
        }
      }
      expect(level).toBeGreaterThan(0);
    }
  });

  /** Mano che avanza fra due campioni: '' se ferme entrambe, 'NF' se si muovono insieme. */
  const moving = (a: Skeleton, b: Skeleton): string =>
    (dist(a.wristN, b.wristN) > 0.05 ? 'N' : '') + (dist(a.wristF, b.wristF) > 0.05 ? 'F' : '');

  it('REQ-EX-03: bruco, una mano alla volta, e l’altra resta ferma a terra', () => {
    const s = frames('bruco');
    const order: string[] = [];
    let last = '';
    // Dal primo passo (posa `fold`) all'ultimo (ritorno a `fold`).
    for (let i = N / 6; i < (N * 5) / 6; i++) {
      const m = moving(s[i]!, s[i + 1]!);
      expect(m, `campione ${i}`).not.toBe('NF');
      for (const [hand, wrist] of [
        ['N', 'wristN'],
        ['F', 'wristF'],
      ] as const) {
        if (m !== '' && m !== hand) expect(s[i]![wrist][1], `campione ${i}`).toBeCloseTo(4, 1);
      }
      if (m !== '' && m !== last) order.push(m);
      last = m;
    }
    // Quattro passi all'andata, quattro al ritorno in ordine inverso.
    expect(order.join('')).toBe('NFNFFNFN');
  });

  it('REQ-EX-03: bruco, ogni passo di mano solleva il polso', () => {
    const s = frames('bruco').slice(N / 6, (N * 5) / 6);
    for (const wrist of HANDS) {
      let lifts = 0;
      s.forEach((f, i) => {
        if (i > 0 && f[wrist][1] > 8 && s[i - 1]![wrist][1] <= 8) lifts++;
      });
      expect(lifts, wrist).toBe(4);
    }
  });

  it('REQ-ANI-01: bruco, il corpo non si ferma fra un passo di mano e il successivo', () => {
    const clip = clipOf('bruco');
    // Andata e ritorno, esclusi gli estremi e la tenuta in plank (0,5 … 0,525).
    for (const [from, to] of [
      [1 / 6, 0.5],
      [0.525, 5 / 6],
    ] as const) {
      for (let u = from + 0.04; u < to - 0.04; u += 1 / N) {
        expect(dist(at(clip, u).shoulder, at(clip, u + 1 / N).shoulder), `u=${u}`).toBeGreaterThan(
          0.1,
        );
      }
    }
  });

  it('REQ-EX-03: gatto e mucca, curvature opposte e graduali del dorso', () => {
    const clip = clipOf('gatto-e-mucca');
    const bend = (u: number): number => poseAt(clip, u).pose.spine!;
    expect(bend(0)).toBeGreaterThanOrEqual(10);
    expect(bend(0.5)).toBeLessThanOrEqual(-8);
    for (let i = 0; i < N; i++) {
      expect(Math.abs(bend((i + 1) / N) - bend(i / N)), `campione ${i}`).toBeLessThan(0.2);
    }
  });

  it('REQ-EX-03: le altre clip non usano i campi nuovi (dorso diritto, andatura di sempre)', () => {
    const own: Record<string, string> = {
      burpee: 'arcX',
      bruco: 'ease moves',
      'gatto-e-mucca': 'spine',
    };
    for (const { id, animation } of EXERCISES) {
      const json = JSON.stringify(animation);
      const used = ['arcX', 'ease', 'moves', 'spine'].filter((k) => json.includes(`"${k}":`));
      expect(used.join(' '), id).toBe(own[id] ?? '');
    }
  });
});
