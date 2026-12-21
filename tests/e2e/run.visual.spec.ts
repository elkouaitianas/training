/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

const pages = ['reps', 'time', 'transition', 'rest', 'countdown'] as const;
const sizes = [
  [360, 640],
  [640, 360],
  [800, 1280],
  [1920, 1080],
] as const;
const phaseToken = {
  reps: 'work',
  time: 'work',
  transition: 'prep',
  rest: 'rest',
  countdown: 'prep',
} as const;

// Le dimensioni sono fissate dal test: basta un progetto.
test.beforeEach(({ browserName }, info) => {
  expect(browserName).toBe('chromium');
  test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
});

/** Rettangoli dei blocchi visibili. Le parti di uno stesso gruppo possono toccarsi. */
function boxes(page: Page) {
  return page.evaluate(() => {
    const groups: [string, string][] = [
      ['meta', '.run-meta span:first-child'],
      ['meta2', '.run-meta span:last-child'],
      ['numero', '.run-count'],
      ['nome', '.run-name'],
      ['sotto', '.run-sub'],
      ['scena', '.run-figure polyline, .run-figure circle, .run-figure .run-band'],
      ['scena', '.run-breath circle, .run-breath text'],
      ['fascia', '.run-breath ~ .run-band'],
      ['pausa', '.run-button:first-child'],
      ['salta', '.run-button:last-child'],
    ];
    return groups.flatMap(([group, selector]) =>
      [...document.querySelectorAll(selector)].map((el) => {
        const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
        return { group, left, top, right, bottom, width, height };
      }),
    );
  });
}

for (const name of pages) {
  for (const theme of ['dark', 'light'] as const) {
    for (const [width, height] of sizes) {
      const id = `${name}-${theme}-${width}x${height}`;
      test(`REQ-RUN-02 / REQ-RUN-13 / REQ-RUN-16 / REQ-RUN-17: ${id}`, async ({ page }, info) => {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ colorScheme: theme });
        await page.goto(`./?fixture=${name}`);
        await expect(page.locator('.run-count')).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        const path = info.outputPath(`${id}.png`);
        await page.screenshot({ path });
        await info.attach(id, { path, contentType: 'image/png' });

        const all = await boxes(page);
        const expected = name === 'countdown' ? ['numero'] : ['numero', 'nome', 'scena', 'pausa'];
        expect(all.map((b) => b.group)).toEqual(expect.arrayContaining(expected));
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
        if (height > width) {
          expect(of('numero').height).toBeGreaterThanOrEqual(height * 0.18);
          if (name !== 'countdown') expect(of('nome').height).toBeGreaterThanOrEqual(height * 0.05);
        }
        for (const button of all.filter((b) => b.group === 'pausa' || b.group === 'salta')) {
          expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(48);
        }

        // Numeri pieni: nessun effetto sul numero né sui suoi contenitori.
        const effects = await page.locator('.run-count').evaluate((el) => {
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

        // Il colore del numero è il token della fase (i valori dei token sono in theme.spec).
        const colors = await page.evaluate((token) => {
          const probe = document.createElement('span');
          document.body.append(probe);
          const of = (name: string) => {
            probe.style.color = `var(--${name})`;
            return getComputedStyle(probe).color;
          };
          const color = (selector: string) => {
            const el = document.querySelector(selector);
            return el && getComputedStyle(el).color;
          };
          return {
            count: [color('.run-count'), of(token)],
            meta: [color('.run-meta'), of('muted')],
          };
        }, phaseToken[name]);
        expect(colors.count[0]).toBe(colors.count[1]);
        if (name !== 'countdown') expect(colors.meta[0]).toBe(colors.meta[1]);
      });
    }
  }
}

test('REQ-RUN-16: la figura è disegnata sopra la fascia del tappetino', async ({ page }) => {
  await page.goto('./?fixture=reps');
  await expect(page.locator('.figure-mat')).toBeHidden();
  // Con gli eventi attivi sulla fascia, il punto in cui si toccano dice chi sta sopra.
  const onTop = await page.locator('.run-figure').evaluate((box) => {
    const band = box.querySelector('.run-band')!.getBoundingClientRect();
    const hits = new Set<string>();
    for (let x = band.left; x < band.right; x += 2) {
      for (let y = band.top; y < band.bottom; y += 1) {
        const el = document.elementFromPoint(x, y)!;
        if (el.closest('polyline, circle')) hits.add('figura');
      }
    }
    return [...hits];
  });
  expect(onTop).toEqual(['figura']);
});

test('REQ-RUN-18: la fascia è larga quanto il progresso e sta sul suolo', async ({ page }) => {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.goto('./?fixture=reps');
    const band = (await page.getByTestId('band').boundingBox())!;
    const fill = (await page.getByTestId('band-fill').boundingBox())!;
    expect(Math.abs(fill.width / band.width - 0.45)).toBeLessThanOrEqual(0.01);
    // La linea del suolo della figura (y = -1 .. 9) coincide con la fascia.
    const ground = await page.locator('.run-figure svg').evaluate((svg: SVGSVGElement) => {
      const m = svg.getScreenCTM()!;
      return { top: m.f - m.d, height: 10 * m.d };
    });
    expect(Math.abs(band.y - ground.top)).toBeLessThanOrEqual(1);
    expect(Math.abs(band.height - ground.height)).toBeLessThanOrEqual(1);
  }
});
