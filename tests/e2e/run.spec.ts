/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

/* Pagina di prova `session`: 3 s di avvio, poi flessioni (10 rip., 24 s) e squat (20 s) per 2 giri,
 * transizione 5 s, riposo tra i giri 20 s (15 s di riposo e 5 s di transizione). */

/** Voci dello storico lette da IndexedDB, senza passare dal codice dell'app. */
const readHistory = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const open = indexedDB.open('home-workout-prova');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction('history').objectStore('history').getAll();
          all.onerror = () => reject(all.error);
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result as Record<string, unknown>[]);
          };
        };
      }),
  );

/** Orologio fermo; `at(ms)` porta il tempo a `ms` dopo il tocco su "Inizia". */
async function startSession(page: Page) {
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./?fixture=session');
  await page.clock.pauseAt(new Date('2026-03-01T09:00:10Z'));
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('.run-count')).toHaveText('3');
  let now = 0;
  return async (ms: number) => {
    await page.clock.runFor(ms - now);
    now = ms;
  };
}

/** Numero, nome e riga sotto il nome ('' se assente). */
async function expectScreen(page: Page, count: string, name: string, sub = '') {
  await expect(page.locator('.run-count')).toHaveText(count);
  await expect(page.locator('.run-name')).toHaveText(name);
  await expect(page.locator('.run-sub')).toHaveText(sub ? [sub] : []);
}

test('REQ-RUN-03 / 04 / 06 / 07 / 15, REQ-HIST-01: workout completo e riepilogo', async ({
  page,
}) => {
  const at = await startSession(page);
  const meta = page.locator('.run-meta');
  const word = page.locator('.run-breath text');
  const skip = page.getByRole('button', { name: /^Salta/ });

  await at(1500);
  await expect(page.locator('.run-count')).toHaveText('2');
  await expect(page.getByRole('button')).toHaveCount(0);
  await at(2900);
  await expect(page.locator('.run-count')).toHaveText('1');

  // Esercizio a ripetizioni: non finisce da solo prima del tocco (REQ-RUN-03).
  await at(3100);
  await expectScreen(page, '10', 'Flessioni');
  await expect(meta).toHaveText('Giro 1 di 200:03');
  expect(await readHistory(page)).toMatchObject([
    { workoutId: 'prova-sessione', workoutName: 'Prova sessione', completed: false },
  ]);
  await at(10_000);
  await expectScreen(page, '10', 'Flessioni');
  await page.locator('.run-count').click();
  await expectScreen(page, '5', 'Squat', 'Preparati');

  // Esercizio a tempo: conto alla rovescia e passaggio automatico (REQ-RUN-04).
  await at(15_100);
  await expectScreen(page, '20', 'Squat');
  await at(30_500);
  await expectScreen(page, '5', 'Squat');

  // Riposo con respiro guidato (REQ-RUN-06, 07).
  await at(35_100);
  await expectScreen(page, '0:15', 'Riposo', 'Dopo: Flessioni');
  await expect(word).toHaveText('Inspira');
  await expect(skip).toHaveAccessibleName('Salta riposo');
  await at(39_100);
  await expect(word).toHaveText('Espira');
  await at(43_100);
  await expect(word).toHaveText('Inspira');
  await at(49_900);
  await expectScreen(page, '0:01', 'Riposo', 'Dopo: Flessioni');

  // Ultimi 5 s: la schermata è la transizione (REQ-RUN-07).
  await at(50_100);
  await expectScreen(page, '5', 'Flessioni', 'Preparati');
  await expect(word).toHaveCount(0);
  await expect(skip).toHaveAccessibleName('Salta esercizio');

  await at(55_100);
  await expectScreen(page, '10', 'Flessioni');
  await expect(meta).toHaveText('Giro 2 di 200:55');
  await at(64_000);
  await page.locator('.run-count').click();
  await expectScreen(page, '5', 'Squat', 'Preparati');
  await at(88_900);
  await expectScreen(page, '1', 'Squat');
  await at(89_100);

  await expect(page.locator('h1')).toHaveText('Allenamento completato');
  await expect.poll(async () => (await readHistory(page))[0]?.completed).toBe(true);
  const history = await readHistory(page);
  expect(history).toHaveLength(1);
  const entry = history[0]!;
  expect(entry).toMatchObject({ exercisesCompleted: 4, roundsCompleted: 2, completed: true });
  expect(entry.durationMs).toBeCloseTo(89_000, -1);
  // I valori a schermo sono quelli salvati (REQ-RUN-15).
  const seconds = Math.floor((entry.durationMs as number) / 1000);
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  await expect(page.locator('.summary-row')).toHaveText([
    `Durata${mm}:${ss}`,
    `Esercizi completati${String(entry.exercisesCompleted)}`,
    `Giri completati${String(entry.roundsCompleted)}`,
  ]);

  // "Fine" torna alla partenza; la voce resta dopo il ricaricamento (REQ-HIST-01).
  await page.getByRole('button', { name: 'Fine' }).click();
  await expect(page.getByRole('button', { name: 'Inizia' })).toBeVisible();
  await page.reload();
  expect(await readHistory(page)).toEqual(history);
});

test.describe('parola del respiro (REQ-RUN-07, REQ-RUN-13)', () => {
  test.beforeEach(({ browserName }, info) => {
    expect(browserName).toBe('chromium');
    test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
  });

  // Prototipo: clamp(1.4rem, 6vmin, 2.2rem).
  for (const [width, height, size] of [
    [360, 640, 22.4],
    [640, 360, 22.4],
    [800, 1280, 35.2],
    [1920, 1080, 35.2],
  ] as const) {
    test(`REQ-RUN-07 / REQ-RUN-13: dimensione e posizione a ${width}x${height}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto('./?fixture=rest');
      const word = page.locator('.run-breath text');
      await page.evaluate(() => document.fonts.ready);
      const font = await word.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(Math.abs(font / size - 1)).toBeLessThanOrEqual(0.1);
      const box = (await word.boundingBox())!;
      // Il riquadro è quello disegnato: nessuna riduzione dovuta al viewBox.
      expect(box.height).toBeGreaterThanOrEqual(size * 0.9);
      const ring = (await page.locator('.run-breath circle').first().boundingBox())!;
      const band = (await page.getByTestId('band').boundingBox())!;
      // Altezza delle maiuscole circa 0,75 em sopra la linea di base, che è a 0,2 em sotto il box.
      const baseline = await word.evaluate((el: SVGTextElement) => {
        const svg = el.ownerSVGElement!.getBoundingClientRect();
        return svg.bottom + 0.2 * parseFloat(getComputedStyle(el).fontSize);
      });
      expect(baseline - 0.75 * font).toBeGreaterThanOrEqual(ring.y + ring.height - 1);
      expect(baseline + 0.22 * font).toBeLessThanOrEqual(band.y + 1);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    });
  }
});
