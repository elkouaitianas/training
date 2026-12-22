/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';
import { EXERCISES } from '../../src/content/exercises';

/** Il nome più lungo del catalogo. */
const LONGEST = [...EXERCISES].sort((a, b) => b.name.length - a.name.length)[0]!;

const fixtures = ['reps', 'time', 'transition', 'rest', 'countdown'] as const;
const pages: [string, string][] = [
  ...fixtures.map((name): [string, string] => [name, name]),
  ...fixtures.map((name): [string, string] => [`${name}-lungo`, `${name}&exercise=${LONGEST.id}`]),
  // Il numero più largo del riposo.
  ['rest-90s', `rest&remaining=90000&exercise=${LONGEST.id}`],
];
const sizes = [
  [360, 640],
  [640, 360],
  [800, 1280],
  [1920, 1080],
] as const;

// Le dimensioni sono fissate dal test: basta un progetto.
test.beforeEach(({ browserName }, info) => {
  expect(browserName).toBe('chromium');
  test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
});

/**
 * Riquadri dello strato sotto. In orizzontale conta il testo disegnato (un nome che esce dalla
 * sua colonna si vede), in verticale il riquadro dell'elemento.
 */
function boxes(page: Page) {
  return page.evaluate(() => {
    const groups: [string, string][] = [
      ['meta', '.run-meta span:first-child'],
      ['meta2', '.run-meta span:last-child'],
      ['numero', '.run-count'],
      ['nome', '.run-name'],
      ['sotto', '.run-sub'],
      ['scena', '.run-figure svg'],
      ['scena', '.run-orb'],
      ['pausa', '.run-button:first-child'],
      ['salta', '.run-button:last-child'],
    ];
    return groups.flatMap(([group, selector]) =>
      [...document.querySelectorAll(`.l-empty ${selector}`)].map((el) => {
        const box = el.getBoundingClientRect();
        let { left, right } = box;
        const text = ['numero', 'nome', 'sotto'].includes(group);
        if (text) {
          const range = document.createRange();
          range.selectNodeContents(el);
          ({ left, right } = range.getBoundingClientRect());
        }
        const { top, bottom, height, width } = box;
        return { group, left, top, right, bottom, width, height };
      }),
    );
  });
}

/** Contrasto minimo tra i testi e lo sfondo, per ciascuno dei due strati. */
function contrasts(page: Page) {
  return page.evaluate(() => {
    const context = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
    const luminance = (color: string) => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    return ['.l-empty', '.l-full'].map((layer) => {
      const root = document.querySelector(layer)!;
      const back = luminance(getComputedStyle(root).backgroundColor);
      const texts = root.querySelectorAll('.run-meta, .run-count, .run-name, .run-sub');
      const ratios = [...texts].map((el) => {
        const front = luminance(getComputedStyle(el).color);
        return (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05);
      });
      const orb = root.querySelector('.run-orb');
      if (orb) {
        const style = getComputedStyle(orb);
        const [a, b] = [luminance(style.color), luminance(style.backgroundColor)];
        ratios.push((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
      }
      return Math.min(...ratios);
    });
  });
}

for (const [name, query] of pages) {
  for (const theme of ['dark', 'light'] as const) {
    for (const [width, height] of sizes) {
      const id = `${name}-${theme}-${width}x${height}`;
      test(`REQ-RUN-02 / REQ-RUN-13 / REQ-RUN-16 / REQ-RUN-17: ${id}`, async ({ page }, info) => {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ colorScheme: theme });
        await page.goto(`./?fixture=${query}`);
        await expect(page.locator('.l-empty .run-count')).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        const path = info.outputPath(`${id}.png`);
        await page.screenshot({ path });
        await info.attach(id, { path, contentType: 'image/png' });

        const all = await boxes(page);
        expect(all.map((b) => b.group)).toEqual(
          expect.arrayContaining(['numero', 'nome', 'scena', 'pausa', 'salta']),
        );
        for (const a of all) {
          expect(a.width, a.group).toBeGreaterThan(0);
          expect(a.left, `${a.group} a sinistra`).toBeGreaterThanOrEqual(0);
          expect(a.top, `${a.group} in alto`).toBeGreaterThanOrEqual(0);
          expect(a.right, `${a.group} a destra`).toBeLessThanOrEqual(width);
          expect(a.bottom, `${a.group} in basso`).toBeLessThanOrEqual(height);
          for (const b of all) {
            if (a.group >= b.group) continue;
            const overlap =
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
            expect(overlap, `${a.group} sopra ${b.group}`).toBe(false);
          }
        }

        const of = (group: string) => all.find((b) => b.group === group)!;
        // La figura non si riduce a un francobollo per far posto ai testi.
        expect(of('scena').height).toBeGreaterThanOrEqual(height * 0.2);
        if (height > width) {
          expect(of('numero').height).toBeGreaterThanOrEqual(height * 0.18);
          expect(of('nome').height).toBeGreaterThanOrEqual(height * 0.05);
        }
        for (const button of all.filter((b) => b.group === 'pausa' || b.group === 'salta')) {
          expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(48);
        }
        expect(of('pausa').left).toBeLessThan(of('salta').left);

        for (const ratio of await contrasts(page)) expect(ratio).toBeGreaterThanOrEqual(7);

        // Numeri pieni: nessun effetto sul numero né sui suoi contenitori.
        const effects = await page.locator('.l-empty .run-count').evaluate((el) => {
          const found: string[] = [];
          for (let node: Element | null = el; node; node = node.parentElement) {
            const s = getComputedStyle(node);
            found.push(
              `${s.textShadow} ${s.filter} ${s.maskImage} ${s.opacity} ${s.backgroundImage}`,
            );
            if (s.backgroundClip === 'text') found.push('text');
          }
          return found;
        });
        expect(new Set(effects)).toEqual(new Set(['none none none 1 none']));
      });
    }
  }
}

/* Telefoni verticali, anche alti: i numeri di tre o più caratteri sono i più stretti. */
const PHONES = [
  [360, 640],
  [360, 800],
  [390, 780],
  [412, 915],
  [800, 1280],
] as const;
const WIDE: [string, string, string][] = [
  ['4:55', 'rest', 'remaining=295000'],
  ['9:55', 'rest', 'remaining=595000'],
  ['120', 'time', 'remaining=120000'],
  ['188', 'time', 'remaining=188000'],
  // Oltre il massimo di oggi (riposo di 9:57): basta che non sia tagliato.
  ['10:00', 'rest', 'remaining=600000'],
];

for (const [text, name, query] of WIDE) {
  for (const [width, height] of PHONES) {
    test(`REQ-RUN-02 / REQ-RUN-13: numero ${text} a ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(`./?fixture=${name}&${query}&exercise=${LONGEST.id}`);
      const count = page.locator('.l-empty .run-count');
      await expect(count).toHaveText(text);
      await page.evaluate(() => document.fonts.ready);
      const all = await boxes(page);
      const number = all.find((b) => b.group === 'numero')!;
      expect(number.left).toBeGreaterThanOrEqual(0);
      expect(number.right).toBeLessThanOrEqual(width);
      if (text.length < 5) expect(number.height).toBeGreaterThanOrEqual(height * 0.18);
      for (const b of all.filter((other) => other.group !== 'numero')) {
        const overlap =
          Math.min(number.right, b.right) - Math.max(number.left, b.left) > 0.5 &&
          Math.min(number.bottom, b.bottom) - Math.max(number.top, b.top) > 0.5;
        expect(overlap, `numero sopra ${b.group}`).toBe(false);
      }
    });
  }
}
