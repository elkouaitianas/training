import { describe, expect, it } from 'vitest';
import { FUNNY_TIPS, tipFor, USEFUL_TIPS, type TipSettings } from './tips';

const settings: TipSettings = { voice: true, rhythm: 'last', level: 'principiante' };

/** "U3" o "S1": tipo e numero della frase nella tabella approvata; "-": nessuna. */
function code(starts: number, chosen: TipSettings = settings): string {
  const tip = tipFor(starts, chosen);
  if (!tip) return '-';
  const useful = USEFUL_TIPS.indexOf(tip);
  return useful >= 0 ? `U${useful + 1}` : `S${FUNNY_TIPS.indexOf(tip) + 1}`;
}

/** I numeri delle frasi utili nell'ordine in cui escono, per i primi `cards` turni. */
function usefulOrder(chosen: TipSettings, cards = 60): string[] {
  const out: string[] = [];
  for (let n = 0; out.length < cards; n++) {
    const shown = code(n, chosen);
    if (shown.startsWith('U')) out.push(shown);
  }
  return out;
}

describe('consigli', () => {
  it('REQ-TIP-02: nei primi 6 allenamenti utile, utile, scherzosa, due volte', () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => code(n))).toEqual(['U1', 'U2', 'S1', 'U3', 'U4', 'S2']);
  });

  it('REQ-TIP-02: dal settimo uno sì e uno no, alternando i tipi a partire da utile', () => {
    const next = Array.from({ length: 12 }, (_, i) => code(6 + i));
    // "Conta" (U5) è vera con "Ultime tre".
    expect(next).toEqual(['-', 'U5', '-', 'S3', '-', 'U6', '-', 'S4', '-', 'U7', '-', 'S5']);
  });

  it('REQ-TIP-02: una frase torna solo dopo tutte le altre del suo tipo', () => {
    const useful: string[] = [];
    const funny: string[] = [];
    for (let n = 0; n < 200; n++) {
      const shown = code(n);
      if (shown.startsWith('U')) useful.push(shown);
      if (shown.startsWith('S')) funny.push(shown);
    }
    const all = (letter: string) => Array.from({ length: 12 }, (_, i) => `${letter}${i + 1}`);
    expect(useful.slice(0, 12)).toEqual(all('U'));
    expect(useful.slice(12, 24)).toEqual(all('U'));
    expect(funny.slice(0, 12)).toEqual(all('S'));
    expect(funny.slice(12, 24)).toEqual(all('S'));
  });

  it.each<[string, Partial<TipSettings>, number[]]>([
    ['Ultime tre', {}, []],
    ['Conta', { rhythm: 'count' }, [5]],
    ['Come prima', { rhythm: 'off' }, [4]],
    ['voce spenta', { voice: false }, [4, 5]],
    ['livello più alto', { level: 'avanzato' }, [9]],
    ['livello intermedio', { level: 'intermedio' }, []],
  ])('REQ-TIP-02: con %s non escono i consigli non veri', (_, patch, missing) => {
    const numbers = Array.from({ length: 12 }, (_, i) => i + 1).filter((n) => !missing.includes(n));
    const chosen = { ...settings, ...patch };
    expect(usefulOrder(chosen, numbers.length)).toEqual(numbers.map((n) => `U${n}`));
  });

  it('REQ-TIP-01: le frasi approvate sono 12 per tipo, con i disegni della tabella', () => {
    const arts = (list: typeof USEFUL_TIPS) => list.map((tip) => tip.art.slice(0, 3)).join(' ');
    expect(arts(USEFUL_TIPS)).toBe('ind ind res ind ind res ind sud ind ind ind ind');
    expect(arts(FUNNY_TIPS)).toBe('div tel div div tel div sud div ind sud sud div');
    expect(new Set([...USEFUL_TIPS, ...FUNNY_TIPS].map((tip) => tip.text)).size).toBe(24);
  });
});
