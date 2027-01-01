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
    const selector =
      'h1, h3, .pre-body li, button, output, .pre-sum b, .pre-sum span, .pre-preview';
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

      // Ogni riga, dal fondo: aperta, il suo nome è in vista; una sola aperta per volta.
      const rows = page.locator('.pre-head');
      for (let i = (await rows.count()) - 1; i >= 0; i--) {
        await rows.nth(i).click();
        await expect(rows.nth(i)).toBeInViewport({ ratio: 1 });
      }
      await expect(page.locator('.pre-body')).toHaveCount(1);
      await shot('-aperto');
      expect(await problems(page)).toEqual([]);
    });
  }
}

test('REQ-PRE-03: la durata si aggiorna subito', async ({ page }) => {
  await page.goto('./?fixture=prestart');
  const duration = page.getByTestId('duration');
  await expect(duration).toHaveText('7:48');
  await page.getByRole('button', { name: 'Giri: più' }).click();
  await expect(duration).toHaveText('9:27');
});

test('REQ-UI-01 / REQ-NFR-05: contrasti e contorno del fuoco nei due temi', async ({ page }) => {
  for (const colorScheme of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('./?fixture=prestart');
    await expect(page.locator('.pre-text').first()).toBeVisible();
    const ratios = await page.evaluate(() => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const lum = (color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => {
          const c = v / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const ratio = (a: string, b: string) => {
        const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
        return (hi! + 0.05) / (lo! + 0.05);
      };
      const style = (selector: string) => getComputedStyle(document.querySelector(selector)!);
      const bg = style('.prestart').backgroundColor;
      return [
        ratio(style('.prestart h1').color, bg),
        ratio(style('.pre-text span').color, bg),
        ratio(style('.pre-start').color, style('.pre-start').backgroundColor),
      ];
    });
    for (const value of ratios) expect(value).toBeGreaterThanOrEqual(7);
    await page.keyboard.press('Tab');
    const back = page.getByRole('button', { name: 'Indietro' });
    await expect(back).toBeFocused();
    await expect(back).toHaveCSS('outline-style', 'solid');
    await expect(back).toHaveCSS('outline-width', '3px');
  }
});

test('REQ-NFR-05: al limite il fuoco resta sul pulsante', async ({ page }) => {
  await page.goto('./?fixture=prestart');
  const duration = page.getByTestId('duration');
  for (const name of ['Riposo tra giri, secondi: meno', 'Giri: meno']) {
    const button = page.getByRole('button', { name });
    await button.focus();
    for (let i = 0; i < 80 && (await button.getAttribute('aria-disabled')) !== 'true'; i++)
      await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(button).toBeFocused();
    await expect(button).toHaveCSS('opacity', '0.35');
    const before = await duration.textContent();
    await page.keyboard.press('Enter');
    await expect(duration).toHaveText(before!);
    await expect(button).toBeFocused();
  }
});

test('REQ-PRE-04: Inizia, poi 3-2-1, poi il primo esercizio', async ({ page }) => {
  await page.clock.install();
  await page.goto('./?fixture=prestart');
  await page.getByRole('button', { name: 'Inizia' }).click();
  const count = page.locator('.run-countdown .l-empty .run-count');
  for (const n of ['3', '2', '1']) {
    await expect(count).toHaveText(n);
    await page.clock.runFor(1000);
  }
  await expect(page.locator('.l-empty .run-name')).toHaveText('Flessioni sulle ginocchia');
  await expect(count).toHaveCount(0);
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

test('REQ-RUN-09 / D-101: nel conto dopo "Riprendi", Indietro torna alla pausa', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('./');
  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await page.locator('.all-row', { hasText: 'Corpo intero rapido' }).click();
  await page.getByRole('button', { name: 'Inizia' }).click();
  await page.clock.runFor(600);
  await page.getByRole('button', { name: 'Salta preparazione' }).click();
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.getByRole('button', { name: 'Riprendi' }).click();
  const resuming = page.locator('.run-resume');
  await expect(resuming).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('In pausa');
  await expect
    .poll(() => page.evaluate(() => (history.state as { screen: string }).screen))
    .toBe('session');
  await page.clock.runFor(5000);
  await expect(resuming).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('In pausa');
});
