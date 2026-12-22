/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

/* REQ-RUN-12 (D-072): schermo intero solo nel browser. Si usa l'API vera del browser; si contano
 * le chiamate e, per i casi che il browser di prova non sa produrre, si simulano. */

// Il comportamento non dipende dalle dimensioni: basta il progetto del telefono.
test.beforeEach(({ browserName }, info) => {
  expect(browserName).toBe('chromium');
  test.skip(info.project.name !== 'Pixel 7', 'basta un progetto');
});

async function prepare(page: Page, mode: 'browser' | 'standalone' | 'rifiuto') {
  await page.addInitScript((mode) => {
    const original = Element.prototype.requestFullscreen;
    const counter = { richieste: 0 };
    Object.assign(window, counter);
    Element.prototype.requestFullscreen = function (options) {
      (window as unknown as typeof counter).richieste++;
      if (mode === 'rifiuto') return Promise.reject(new TypeError('Permissions check failed'));
      return original.call(this, options);
    };
    if (mode !== 'standalone') return;
    const match = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      const list = match(query);
      if (query === '(display-mode: standalone)')
        Object.defineProperty(list, 'matches', { value: true });
      return list;
    };
  }, mode);
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./');
  await page.locator('.l-empty .home-start').waitFor();
}

const calls = (page: Page) =>
  page.evaluate(() => (window as unknown as { richieste: number }).richieste);
const full = (page: Page) => page.evaluate(() => document.fullscreenElement !== null);
const meta = (page: Page) => page.locator('.l-empty .run-meta span').last();

/** L'allenamento è in corso: la schermata resta quella e il tempo avanza. */
async function expectRunning(page: Page) {
  const before = (await meta(page).textContent())!;
  await page.clock.runFor(3000);
  await expect(meta(page)).not.toHaveText(before);
  await expect(page.locator('main.run')).toBeVisible();
  await expect(page.locator('main.pause')).toHaveCount(0);
}

const start = (page: Page) => page.getByRole('button', { name: 'Inizia', exact: true }).click();

for (const from of ['Home', 'dettagli'] as const) {
  test(`REQ-RUN-12: nel browser "Inizia" (${from}) chiede lo schermo intero; uscirne non ferma`, async ({
    page,
  }) => {
    await prepare(page, 'browser');
    if (from === 'dettagli') await page.getByRole('button', { name: 'Vedi esercizi' }).click();
    expect(await calls(page)).toBe(0);
    await start(page);
    await expect.poll(() => full(page)).toBe(true);
    expect(await calls(page)).toBe(1);
    await expectRunning(page);
    await page.evaluate(() => document.exitFullscreen());
    await expect.poll(() => full(page)).toBe(false);
    await expectRunning(page);
  });
}

test('REQ-RUN-12: app installata (standalone), requestFullscreen non è chiamato', async ({
  page,
}) => {
  await prepare(page, 'standalone');
  await start(page);
  await expectRunning(page);
  expect(await calls(page)).toBe(0);
  expect(await full(page)).toBe(false);
});

test('REQ-RUN-12: richiesta rifiutata, l’allenamento parte e continua', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await prepare(page, 'rifiuto');
  await start(page);
  await expect.poll(() => calls(page)).toBe(1);
  await expectRunning(page);
  expect(await full(page)).toBe(false);
  expect(errors).toEqual([]);
});
