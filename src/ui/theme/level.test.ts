import { readFileSync } from 'node:fs';

const sheet = new CSSStyleSheet();
sheet.replaceSync(readFileSync('src/ui/theme/level.css', 'utf8'));
const rules = Array.from(sheet.cssRules).filter(
  (rule): rule is CSSStyleRule => rule instanceof CSSStyleRule,
);

type Theme = 'light' | 'dark';
type Tone = 'work' | 'rest';
type Layer = 'l-empty' | 'l-full';

/** Cascata dei token di uno strato: regola di base, poi quella del tono. */
function color(layer: Layer, tone: Tone, theme: Theme, token: string): string {
  const selectors = [`.${layer}`, ...(tone === 'rest' ? [`.${layer}[data-tone='rest']`] : [])];
  let value = '';
  for (const selector of selectors) {
    const rule = rules.find((r) => r.selectorText.replaceAll('"', "'") === selector);
    if (!rule) throw new Error(`Regola assente: ${selector}`);
    value = rule.style.getPropertyValue(token).trim() || value;
  }
  const alias = /^var\((--[\w-]+)\)$/.exec(value);
  if (alias) return color(layer, tone, theme, alias[1]!);
  const pair = /^light-dark\(\s*(#[\da-f]{6})\s*,\s*(#[\da-f]{6})\s*\)$/i.exec(value);
  const hex = pair ? pair[theme === 'light' ? 1 : 2]! : value;
  if (!/^#[\da-f]{6}$/i.test(hex)) throw new Error(`Colore non valido per ${token}: ${value}`);
  return hex.toLowerCase();
}

function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((offset) => {
      const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

const tokens = ['--l-bg', '--l-ink', '--l-far', '--l-hot', '--l-act', '--l-on'];
// Tabella di T-901, nell'ordine dei token.
const table: [Layer, Tone, Theme, string][] = [
  ['l-empty', 'work', 'light', '#dfe7fb #0d1b4c #97a6d6 #c43e00 #0d1b4c #dfe7fb'],
  ['l-empty', 'work', 'dark', '#0a1230 #e8edff #4c5d9c #ffd23f #e8edff #0a1230'],
  ['l-empty', 'rest', 'light', '#ffe3d8 #5a1d0a #d9a594 #a83200 #5a1d0a #ffe3d8'],
  ['l-empty', 'rest', 'dark', '#2a0f06 #ffe3d8 #8a4b36 #ffd9a8 #ffe3d8 #2a0f06'],
  ['l-full', 'work', 'light', '#1d3fbf #ffffff #8ea2ea #ffd23f #ffd23f #0d1b4c'],
  ['l-full', 'work', 'dark', '#1d3fbf #ffffff #8ea2ea #ffd23f #ffd23f #0d1b4c'],
  ['l-full', 'rest', 'light', '#8f3313 #ffffff #cf8a70 #ffd9a8 #ffe3d8 #5a1d0a'],
  ['l-full', 'rest', 'dark', '#8f3313 #ffffff #cf8a70 #ffd9a8 #ffe3d8 #5a1d0a'],
];

describe.each(table)('%s, %s, %s', (layer, tone, theme, values) => {
  const get = (token: string) => color(layer, tone, theme, token);

  it('REQ-UI-01: i token hanno i colori della tabella', () => {
    expect(tokens.map(get).join(' ')).toBe(values);
  });

  it.each([
    ['--l-ink', '--l-bg', 4.5],
    ['--l-on', '--l-act', 4.5],
    ['--l-hot', '--l-bg', 3],
  ])('REQ-NFR-05: %s su %s ≥ %s:1', (front, back, minimum) => {
    expect(contrast(get(front), get(back))).toBeGreaterThanOrEqual(minimum);
  });
});

it('REQ-UI-01: gli strati usano carattere, testo e sfondo dei token', () => {
  const rule = rules.find((r) => /^\.l-empty,\s*\.l-full$/.test(r.selectorText))!;
  expect(rule.style.getPropertyValue('font-family')).toBe('var(--l-font)');
  expect(rule.style.getPropertyValue('color')).toBe('var(--l-ink)');
  expect(rule.style.getPropertyValue('background-color')).toBe('var(--l-bg)');
  const root = rules.find((r) => r.selectorText === ':root')!;
  expect(root.style.getPropertyValue('--l-font')).toBe(
    "'Schibsted Grotesk', system-ui, sans-serif",
  );
});
