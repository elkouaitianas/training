import { readFileSync } from 'node:fs';
const tokens = readFileSync('src/ui/theme/tokens.css', 'utf8');

const sheet = new CSSStyleSheet();
sheet.replaceSync(tokens);
const root = Array.from(sheet.cssRules).find(
  (rule): rule is CSSStyleRule => rule instanceof CSSStyleRule && rule.selectorText === ':root',
);
if (!root) throw new Error('Tavolozza del tema assente');
const style = root.style;

// Usa i due argomenti di light-dark dal CSS. Rifiuta colori non opachi.
function luminance(token: string, theme: 'light' | 'dark'): number {
  const value = style.getPropertyValue(token).trim();
  const colors = /^light-dark\(\s*(#[\da-f]{6})\s*,\s*(#[\da-f]{6})\s*\)$/i.exec(value);
  const hex = colors?.[theme === 'light' ? 1 : 2];
  if (!hex) throw new Error(`Colore non valido per ${token}: ${value}`);
  const linear = (offset: number) => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(1) + 0.7152 * linear(3) + 0.0722 * linear(5);
}

for (const theme of ['light', 'dark'] as const) {
  it(`REQ-RUN-01: ${theme}, giro e tempo sono attenuati rispetto al testo principale`, () => {
    const ink = luminance('--ink', theme);
    const muted = luminance('--muted', theme);
    for (const token of ['--bg', '--band']) {
      const background = luminance(token, theme);
      expect(muted).toBeGreaterThan(Math.min(ink, background));
      expect(muted).toBeLessThan(Math.max(ink, background));
    }
  });

  it.each([
    ['--ink', '--bg', 7],
    ['--ink', '--band', 7],
    ['--muted', '--bg', 7],
    ['--muted', '--band', 7],
    ['--work', '--bg', 6],
    ['--prep', '--bg', 6],
    ['--rest', '--bg', 6],
  ] as const)(`REQ-RUN-02: ${theme}, %s su %s ≥ %i:1`, (text, background, minimum) => {
    const a = luminance(text, theme);
    const b = luminance(background, theme);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    expect(ratio).toBeGreaterThanOrEqual(minimum);
  });
}
