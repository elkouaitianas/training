/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import { EXERCISES } from '../../src/content/exercises';

const pages = ['pause', 'pause-long', 'confirm', 'summary', 'summary-ended'] as const;
/** Il nome più lungo del catalogo. */
const LONGEST = [...EXERCISES].sort((a, b) => b.name.length - a.name.length)[0]!.id;
const URLS: Partial<Record<(typeof pages)[number], string>> = {
  confirm: 'pause',
  'pause-long': `pause&exercise=${LONGEST}`,
};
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

for (const name of pages) {
  for (const theme of ['dark', 'light'] as const) {
    for (const [width, height] of sizes) {
      const id = `${name}-${theme}-${width}x${height}`;
      const req = name.startsWith('summary') ? 'REQ-RUN-15' : 'REQ-RUN-09';
      test(`${req} / REQ-RUN-13: ${id}`, async ({ page }, info) => {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ colorScheme: theme });
        await page.goto(`./?fixture=${URLS[name] ?? name}`);
        if (name === 'confirm') {
          await page.getByRole('button', { name: 'Termina allenamento' }).click();
        }
        await expect(page.locator('h1')).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        const path = info.outputPath(`${id}.png`);
        await page.screenshot({ path });
        await info.attach(id, { path, contentType: 'image/png' });

        const boxes = await page.evaluate(() =>
          [...document.querySelectorAll('h1, h2, p, dt, dd, button')].map((el) => {
            const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
            const cut = el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 1;
            const name = el.textContent!;
            return {
              name,
              button: el.tagName === 'BUTTON',
              cut,
              left,
              top,
              right,
              bottom,
              width,
              height,
            };
          }),
        );
        const buttons = {
          pause: 4,
          'pause-long': 4,
          confirm: 2,
          summary: 1,
          'summary-ended': 1,
        }[name];
        expect(boxes.filter((b) => b.button)).toHaveLength(buttons);
        for (const [i, a] of boxes.entries()) {
          expect(a.width, a.name).toBeGreaterThan(0);
          expect(a.left, `${a.name} a sinistra`).toBeGreaterThanOrEqual(0);
          expect(a.top, `${a.name} in alto`).toBeGreaterThanOrEqual(0);
          expect(a.right, `${a.name} a destra`).toBeLessThanOrEqual(width);
          expect(a.bottom, `${a.name} in basso`).toBeLessThanOrEqual(height);
          if (a.button) {
            expect(Math.min(a.width, a.height), a.name).toBeGreaterThanOrEqual(48);
            expect(a.cut, `${a.name} tagliato`).toBe(false);
          }
          for (const b of boxes.slice(i + 1)) {
            const overlap =
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
            expect(overlap, `${a.name} sopra ${b.name}`).toBe(false);
          }
        }
      });
    }
  }
}
