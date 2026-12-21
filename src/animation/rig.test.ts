import { describe, expect, it } from 'vitest';
import { RIG } from './rig';

describe('RIG', () => {
  it('REQ-ANI-01: proporzioni del prototipo approvato', () => {
    expect(RIG).toEqual({
      torso: 52,
      neck: 9,
      headR: 10.5,
      upperArm: 30,
      forearm: 28,
      thigh: 44,
      shin: 42,
      foot: 15,
    });
  });
});
