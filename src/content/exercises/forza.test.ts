import { it, expect } from 'vitest';
import { poseAt, skeleton } from '../../animation/pose';
import { exerciseById } from '.';

function at(id: string, phase: number) {
  return skeleton(poseAt(exerciseById(id)!.animation, phase).pose);
}

it.each([
  ['affondi-sul-posto', 0.25],
  ['affondi-saltati', 0],
  ['squat-del-gambero', 0.25],
  ['stacco-su-una-gamba', 0.25],
  ['polpacci-su-una-gamba', 0.25],
] as const)('REQ-EX-03: %s inizia a destra e inverte gli appoggi', (id, phase) => {
  const right = at(id, phase);
  const left = at(id, phase + 0.5);
  expect(right.toeN[1]).toBeLessThanOrEqual(6);
  expect(left.toeF[1]).toBeLessThanOrEqual(6);
  expect(right.ankleF[1]).toBeGreaterThan(right.ankleN[1] + 8);
  expect(left.ankleN[1]).toBeGreaterThan(left.ankleF[1] + 8);
  expect(at(id, 1)).toEqual(at(id, 0));
});

it('REQ-ANI-01: gli affondi saltati hanno due fasi di volo', () => {
  for (const phase of [0.25, 0.75]) {
    const s = at('affondi-saltati', phase);
    expect(Math.min(s.toeN[1], s.toeF[1])).toBeGreaterThan(10);
  }
});

it('REQ-ANI-01: le ginocchia appoggiano solo dopo la discesa lenta', () => {
  const id = 'flessioni-lente-in-discesa';
  expect(at(id, 3 / 7).kneeN[1]).toBeGreaterThan(10);
  for (const phase of [4 / 7, 5 / 7, 6 / 7]) {
    expect(at(id, phase).kneeN[1]).toBeLessThan(6);
  }
});

it('REQ-ANI-01: nel nuoto salgono braccio e gamba opposti', () => {
  const a = at('nuoto-da-proni', 0);
  const b = at('nuoto-da-proni', 0.5);
  expect(a.wristN[1]).toBeGreaterThan(a.wristF[1]);
  expect(a.ankleF[1]).toBeGreaterThan(a.ankleN[1]);
  expect(b.wristF[1]).toBeGreaterThan(b.wristN[1]);
  expect(b.ankleN[1]).toBeGreaterThan(b.ankleF[1]);
});
