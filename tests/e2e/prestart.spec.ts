/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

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

/** Ogni elemento, portato in vista, sta nello schermo, non è tagliato e non è coperto. */
function problems(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    const selector = 'h1, h3, li, button, output, .pre-sum b, .pre-sum span, .pre-preview';
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect();
      const label = el.getAttribute('aria-label') ?? el.textContent!.slice(0, 40);
      if (r.width <= 0 || r.height <= 0) found.push(`${label}: vuoto`);
      if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight)
        found.push(`${label}: fuori schermo`);
      if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0)
        found.push(`${label}: tagliato`);
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (!el.contains(hit)) found.push(`${label}: coperto`);
      if (el.tagName === 'BUTTON' && (r.width < 48 || r.height < 48))
        found.push(`${label}: più piccolo di 48 px`);
    }
    return found;
  });
}

for (const theme of ['dark', 'light'] as const) {
  for (const [width, height] of sizes) {
    const id = `prestart-${theme}-${width}x${height}`;
    test(`REQ-PRE-01 / REQ-PRE-02 / REQ-PRE-03: ${id}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height });
      // Movimento ridotto: la freccia non ruota mentre si misura.
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('./?fixture=prestart');
      await page.evaluate(() => document.fonts.ready);
      const shot = async (suffix: string) => {
        const path = info.outputPath(`${id}${suffix}.png`);
        await page.screenshot({ path });
        await info.attach(`${id}${suffix}`, { path, contentType: 'image/png' });
      };
      await shot('');
      await expect(page.getByRole('button', { name: 'Inizia' })).toBeInViewport({ ratio: 1 });
      expect(await problems(page)).toEqual([]);

      await page.getByRole('button', { name: 'Giri e riposi' }).click();
      await page.getByRole('button', { name: /Flessioni sulle ginocchia/ }).click();
      await shot('-aperto');
      await expect(page.locator('li')).toHaveCount(5);
      expect(await problems(page)).toEqual([]);
    });
  }
}

test('REQ-PRE-03: la durata si aggiorna subito', async ({ page }) => {
  await page.goto('./?fixture=prestart');
  const duration = page.getByTestId('duration');
  await expect(duration).toHaveText('7:48');
  await page.getByRole('button', { name: 'Giri e riposi' }).click();
  await page.getByRole('button', { name: 'Giri: più' }).click();
  await expect(duration).toHaveText('9:27');
});

test('REQ-PRE-04: Inizia, poi 3-2-1, poi il primo esercizio', async ({ page }) => {
  await page.clock.install();
  await page.goto('./?fixture=prestart');
  await page.getByRole('button', { name: 'Inizia' }).click();
  const count = page.locator('.run-countdown .run-count');
  for (const n of ['3', '2', '1']) {
    await expect(count).toHaveText(n);
    await page.clock.runFor(1000);
  }
  await expect(page.locator('.run-name')).toHaveText('Flessioni sulle ginocchia');
  await expect(count).toHaveCount(0);
  // Il 3-2-1 era a schermo intero: ora si vedono Pausa e Salta.
  await expect(page.getByRole('button', { name: 'Pausa' })).toBeVisible();
});

test('REQ-RUN-09: Home, Prima della partenza, Inizia, Indietro, pausa', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await page.locator('.all-row', { hasText: 'Corpo intero rapido' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Corpo intero rapido');
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('main.run')).toBeVisible();

  const entry = () => page.evaluate(() => (history.state as { screen: string }).screen);
  const title = page.getByRole('heading', { level: 1 });
  // Più volte di seguito, anche senza altri tocchi: la sessione resta.
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => history.back());
    await expect(title).toHaveText('In pausa');
    await expect.poll(entry).toBe('session');
  }
  await page.getByRole('button', { name: 'Riprendi' }).click();
  await expect(page.locator('main.run')).toBeVisible();
  await page.goBack();
  await expect(title).toHaveText('In pausa');
  await expect.poll(entry).toBe('session');

  await page.getByRole('button', { name: 'Termina allenamento' }).click();
  await page.getByRole('button', { name: 'Sì, termina' }).click();
  await page.getByRole('button', { name: 'Fine' }).click();
  await expect(page.getByRole('button', { name: 'Tutti gli allenamenti' })).toBeVisible();
  await expect.poll(entry).toBe('home');
});
