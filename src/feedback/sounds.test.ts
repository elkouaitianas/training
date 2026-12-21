import { describe, expect, it, vi } from 'vitest';
import type { SoundId } from './cues';
import { createSoundPlayer } from './sounds';

/** API finte condivise dai test di feedback. */
interface Call {
  fn: string;
  args: unknown[];
}

class FakeParam {
  calls: Call[] = [];
  value = 0;
  setValueAtTime = (...args: unknown[]) => void this.calls.push({ fn: 'set', args });
  exponentialRampToValueAtTime = (...args: unknown[]) => void this.calls.push({ fn: 'ramp', args });
}

class FakeNode {
  connected: unknown = null;
  connect(n: unknown) {
    this.connected = n;
    return n;
  }
}
class FakeOsc extends FakeNode {
  type = '';
  frequency = new FakeParam();
  started: number | null = null;
  stopped: number | null = null;
  start(t: number) {
    this.started = t;
  }
  stop(t: number) {
    this.stopped = t;
  }
}
class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeContext {
  currentTime = 10;
  state: 'running' | 'suspended' = 'running';
  destination = { dest: true };
  oscs: FakeOsc[] = [];
  gains: FakeGain[] = [];
  resumed = 0;
  createOscillator() {
    const o = new FakeOsc();
    this.oscs.push(o);
    return o;
  }
  createGain() {
    const g = new FakeGain();
    this.gains.push(g);
    return g;
  }
  resume() {
    this.resumed++;
    this.state = 'running';
    return Promise.resolve();
  }
}

function setup() {
  const ctx = new FakeContext();
  const create = vi.fn(() => ctx as unknown as AudioContext);
  return { ctx, create, player: createSoundPlayer({ createContext: create }) };
}

/** Per ogni tono: frequenza, partenza, picco, attacco, fine del rilascio. */
function tones(ctx: FakeContext) {
  return ctx.oscs.map((o, i) => {
    const g = ctx.gains[i]!;
    const r = g.gain.calls.filter((c) => c.fn === 'ramp');
    return {
      f: o.frequency.calls[0]!.args[0] as number,
      start: o.started! - ctx.currentTime,
      vol: r[0]!.args[0] as number,
      attackEnd: (r[0]!.args[1] as number) - o.started!,
      releaseEnd: (r[1]!.args[1] as number) - o.started!,
      floor: r[1]!.args[0] as number,
      stop: o.stopped! - o.started!,
    };
  });
}
const near = (a: number, b: number) => expect(a).toBeCloseTo(b, 6);

describe('REQ-AUD-05 pack Classico, tabella completa', () => {
  // [freq, partenza, volume, attacco, fine rilascio, stop dopo l'avvio]
  const expected: Record<SoundId, number[][]> = {
    tick: [[880, 0, 0.5, 0.005, 0.12, 0.17]],
    go: [[1320, 0, 0.5, 0.005, 0.55, 0.6]],
    end: [
      [988, 0, 0.45, 0.005, 0.12, 0.17],
      [740, 0.15, 0.45, 0.005, 0.25, 0.3],
    ],
    rest: [[523, 0, 0.4, 0.03, 0.6, 0.65]],
    finish: [
      [523, 0, 0.45, 0.005, 0.14, 0.19],
      [659, 0.14, 0.45, 0.005, 0.14, 0.19],
      [784, 0.28, 0.45, 0.005, 0.14, 0.19],
      [1047, 0.42, 0.45, 0.005, 0.7, 0.75],
    ],
  };
  for (const id of Object.keys(expected) as SoundId[]) {
    it(`REQ-AUD-05 ${id}: ogni nota (frequenza, partenza, volume, attacco, rilascio, stop)`, () => {
      const { ctx, player } = setup();
      player.play(id);
      const got = tones(ctx).map((t) => [t.f, t.start, t.vol, t.attackEnd, t.releaseEnd, t.stop]);
      expect(got).toHaveLength(expected[id].length);
      got.forEach((row, i) =>
        row.forEach((v, j) => expect(v).toBeCloseTo(expected[id][i]![j]!, 6)),
      );
    });
  }
});

describe('REQ-AUD-05 pack Classico', () => {
  it('REQ-AUD-05 tick: 880 Hz, 0.12 s, vol 0.5, attacco 0.005', () => {
    const { ctx, player } = setup();
    player.play('tick');
    const t = tones(ctx);
    expect(t).toHaveLength(1);
    expect(t[0]!.f).toBe(880);
    near(t[0]!.start, 0);
    expect(t[0]!.vol).toBe(0.5);
    near(t[0]!.attackEnd, 0.005);
    near(t[0]!.releaseEnd, 0.12);
    near(t[0]!.stop, 0.17);
    expect(t[0]!.floor).toBe(0.0001);
  });

  it('REQ-AUD-05 go: 1320 Hz, vol 0.5, rilascio 0.55', () => {
    const { ctx, player } = setup();
    player.play('go');
    const t = tones(ctx);
    expect(t).toHaveLength(1);
    expect(t[0]!.f).toBe(1320);
    expect(t[0]!.vol).toBe(0.5);
    near(t[0]!.attackEnd, 0.005);
    near(t[0]!.releaseEnd, 0.55);
    near(t[0]!.stop, 0.6);
  });

  it('REQ-AUD-05 end: 988 Hz poi 740 Hz dopo 0.15 s', () => {
    const { ctx, player } = setup();
    player.play('end');
    const t = tones(ctx);
    expect(t.map((x) => x.f)).toEqual([988, 740]);
    near(t[0]!.start, 0);
    near(t[1]!.start, 0.15);
    near(t[0]!.releaseEnd, 0.12);
    near(t[1]!.releaseEnd, 0.25);
    expect(t.map((x) => x.vol)).toEqual([0.45, 0.45]);
  });

  it('REQ-AUD-05 rest: 523 Hz, 0.6 s, vol 0.4, attacco 0.03', () => {
    const { ctx, player } = setup();
    player.play('rest');
    const t = tones(ctx);
    expect(t).toHaveLength(1);
    expect(t[0]!.f).toBe(523);
    expect(t[0]!.vol).toBe(0.4);
    near(t[0]!.attackEnd, 0.03);
    near(t[0]!.releaseEnd, 0.6);
  });

  it('REQ-AUD-05 finish: 523, 659, 784, 1047 ogni 0.14 s; ultima nota 0.7 s', () => {
    const { ctx, player } = setup();
    player.play('finish');
    const t = tones(ctx);
    expect(t.map((x) => x.f)).toEqual([523, 659, 784, 1047]);
    [0, 0.14, 0.28, 0.42].forEach((s, i) => near(t[i]!.start, s));
    [0.14, 0.14, 0.14, 0.7].forEach((d, i) => near(t[i]!.releaseEnd, d));
    expect(t.map((x) => x.vol)).toEqual([0.45, 0.45, 0.45, 0.45]);
  });

  it('REQ-AUD-05 sinusoidi collegate al gain e alla destinazione', () => {
    const { ctx, player } = setup();
    player.play('tick');
    expect(ctx.oscs[0]!.type).toBe('sine');
    expect(ctx.oscs[0]!.connected).toBe(ctx.gains[0]);
    expect(ctx.gains[0]!.connected).toBe(ctx.destination);
    expect(ctx.gains[0]!.gain.calls[0]).toEqual({ fn: 'set', args: [0.0001, 10] });
  });

  it('REQ-AUD-01 il suono parte a currentTime del contesto (nessun ritardo)', () => {
    const { ctx, player } = setup();
    ctx.currentTime = 42.5;
    player.play('go');
    expect(ctx.oscs[0]!.started).toBe(42.5);
  });
});

describe('REQ-AUD-01 contesto audio', () => {
  it('REQ-AUD-01 nessun contesto finché non serve; unlock lo crea una sola volta', async () => {
    const { create, player } = setup();
    expect(create).not.toHaveBeenCalled();
    await player.unlock();
    await player.unlock();
    player.play('tick');
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('REQ-AUD-01 il primo play crea il contesto', () => {
    const { create, player } = setup();
    player.play('tick');
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('REQ-AUD-01 unlock riprende un contesto sospeso', async () => {
    const { ctx, player } = setup();
    ctx.state = 'suspended';
    await player.unlock();
    expect(ctx.resumed).toBe(1);
  });

  it('REQ-AUD-01 play riprende un contesto sospeso e suona comunque', () => {
    const { ctx, player } = setup();
    ctx.state = 'suspended';
    player.play('tick');
    expect(ctx.resumed).toBe(1);
    expect(ctx.oscs).toHaveLength(1);
  });

  it('REQ-AUD-01 contesto in esecuzione: nessun resume', async () => {
    const { ctx, player } = setup();
    await player.unlock();
    expect(ctx.resumed).toBe(0);
  });

  it('REQ-AUD-01 resume che fallisce o lancia: nessun errore', async () => {
    const { ctx, player } = setup();
    ctx.state = 'suspended';
    ctx.resume = () => Promise.reject(new Error('no'));
    await expect(player.unlock()).resolves.toBeUndefined();
    ctx.resume = () => {
      throw new Error('no');
    };
    await expect(player.unlock()).resolves.toBeUndefined();
  });

  it('REQ-AUD-01 ogni SoundId è definito', () => {
    const { ctx, player } = setup();
    for (const id of ['tick', 'go', 'end', 'rest', 'finish'] as SoundId[]) player.play(id);
    expect(ctx.oscs).toHaveLength(1 + 1 + 2 + 1 + 4);
  });
});

describe('REQ-AUD-01 senza Web Audio', () => {
  it('REQ-AUD-01 createContext che lancia: unlock e play senza errori', async () => {
    const create = vi.fn(() => {
      throw new Error('no audio');
    });
    const player = createSoundPlayer({ createContext: create });
    await expect(player.unlock()).resolves.toBeUndefined();
    expect(() => player.play('tick')).not.toThrow();
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('REQ-AUD-01 senza AudioContext globale: nessun errore', async () => {
    const player = createSoundPlayer();
    await expect(player.unlock()).resolves.toBeUndefined();
    expect(() => player.play('go')).not.toThrow();
  });

  it('REQ-AUD-01 AudioContext globale usato di default (anche webkit)', async () => {
    const ctx = new FakeContext();
    const g = globalThis as unknown as Record<string, unknown>;
    g.webkitAudioContext = function () {
      return ctx;
    };
    try {
      const player = createSoundPlayer();
      player.play('tick');
      expect(ctx.oscs).toHaveLength(1);
    } finally {
      delete g.webkitAudioContext;
    }
    g.AudioContext = function () {
      return ctx;
    };
    try {
      createSoundPlayer().play('tick');
      expect(ctx.oscs).toHaveLength(2);
    } finally {
      delete g.AudioContext;
    }
  });

  it('REQ-AUD-01 un errore durante la sintesi non si propaga', () => {
    const { ctx, player } = setup();
    ctx.createOscillator = () => {
      throw new Error('boom');
    };
    expect(() => player.play('tick')).not.toThrow();
  });
});
