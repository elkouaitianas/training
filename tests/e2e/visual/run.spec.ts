/// <reference lib="dom" />
import { expect, test } from '@playwright/test';

/* Immagini di riferimento dell'allenamento (TD-03). Le pagine `?fixture=` hanno uno stato fisso:
 * l'orologio è fermo per costruzione e la figura dipende solo dal tempo dello stato. */

const SCREENS = [
  ['esercizio', 'time'],
  ['transizione', 'transition'],
  ['riposo', 'rest'],
  ['pausa', 'pause'],
] as const;
const SIZES = [
  ['verticale', 412, 839],
  ['orizzontale', 839, 412],
] as const;

/* Il disegno del testo non dipende dal browser né dai caratteri configurati nel sistema: senza
 * hinting e senza bordi colorati (subpixel), che fontconfig attiva di solito su Ubuntu. */
const executablePath = process.env['PW_CHROMIUM_PATH'];
test.use({
  launchOptions: {
    args: ['--font-render-hinting=none', '--disable-lcd-text'],
    ...(executablePath ? { executablePath } : {}),
  },
});

// Le dimensioni sono fissate dal test: basta un progetto.
test.beforeEach(({ browserName }, info) => {
  expect(browserName).toBe('chromium');
  test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
});

for (const [screen, fixture] of SCREENS) {
  for (const theme of ['dark', 'light'] as const) {
    for (const [orientation, width, height] of SIZES) {
      const id = `${screen}-${theme === 'dark' ? 'scuro' : 'chiaro'}-${orientation}`;
      const req = fixture === 'pause' ? 'REQ-RUN-09' : 'REQ-RUN-16';
      test(`${req} / REQ-UI-01: immagine di riferimento, ${id}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
        await page.goto(`./?fixture=${fixture}&exercise=squat`);
        await expect(page.locator('h1, .l-empty .run-count').first()).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        await expect(page).toHaveScreenshot(`${id}.png`);
      });
    }
  }
}
