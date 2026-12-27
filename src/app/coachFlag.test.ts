import { afterEach, describe, expect, it } from 'vitest';
import { readCoachFlag } from './coachFlag';

afterEach(() => localStorage.clear());

describe('scelta di visibilità del Coach (T-935)', () => {
  it('?coach=1 la salva, ?coach=0 la toglie, il resto non la tocca', () => {
    expect(readCoachFlag('')).toBe(false);
    expect(readCoachFlag('?coach=2')).toBe(false);
    expect(readCoachFlag('?coach=1')).toBe(true);
    expect(localStorage.getItem('coach')).toBe('1');
    expect(readCoachFlag('')).toBe(true);
    expect(readCoachFlag('?altro=0')).toBe(true);
    expect(readCoachFlag('?coach=0')).toBe(false);
    expect(localStorage.getItem('coach')).toBeNull();
  });

  it('legge l’indirizzo della pagina', () => {
    expect(readCoachFlag()).toBe(false);
  });

  it('senza salvataggio vale solo l’indirizzo', () => {
    const broken = () => {
      throw new DOMException('', 'SecurityError');
    };
    expect(readCoachFlag('?coach=1', broken)).toBe(true);
    expect(readCoachFlag('', broken)).toBe(false);
  });
});
