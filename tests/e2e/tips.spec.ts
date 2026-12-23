/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';
import { FUNNY_TIPS, USEFUL_TIPS } from '../../src/content/tips';

/* Cartolina con i consigli nel conto iniziale di 10 s (D-082). App vera, orologio fermo. */

// Le dimensioni le impostano le prove: basta un progetto.
test.beforeEach(({ browserName }, info) => {
  expect(browserName).toBe('chromium');
  test.skip(info.project.name !== 'Pixel 7', 'basta un progetto');
});

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
const card = (page: Page) => page.locator('.tip-card');
const count = (page: Page) => page.locator('.l-empty .run-count');

/** Home con l'orologio fermo. */
async function home(page: Page) {
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./');
  await page.locator('.l-empty .home-start').waitFor();
  await page.clock.pauseAt(new Date('2026-03-01T09:00:10Z'));
}

/** Tocca "Inizia" e porta il conto iniziale a `ms`. */
async function start(page: Page, ms = 2000) {
  await button(page, 'Inizia').click();
  await expect(count(page)).toHaveText('10');
  await page.clock.runFor(ms);
}

/** Impostazioni salvate, lette da IndexedDB. */
const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        const request = indexedDB.open('home-workout');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const all = request.result.transaction('settings').objectStore('settings').getAll();
          all.onerror = () => reject(all.error);
          all.onsuccess = () => {
            request.result.close();
            const rows = all.result as { key: string; value: unknown }[];
            resolve(Object.fromEntries(rows.map((row) => [row.key, row.value])));
          };
        };
      }),
  );

test('REQ-TIP-01: compare a 1 s e se ne va da sola prima del 3-2-1', async ({ page }) => {
  await home(page);
  await start(page, 900);
  await expect(card(page)).toHaveCount(0);
  await page.clock.runFor(200);
  await expect(card(page)).toHaveText(`${USEFUL_TIPS[0]!.text} Tocca per chiudere.`);
  await expect(card(page)).toBeInViewport({ ratio: 1 });
  await page.clock.runFor(4800);
  await expect(card(page)).not.toHaveClass(/tip-out/);
  await page.clock.runFor(200);
  await expect(card(page)).toHaveClass(/tip-out/);
  await page.clock.runFor(300);
  await expect(card(page)).toHaveCount(0);
  // Restano 4 s: il 3-2-1 parte senza cartolina.
  await expect(count(page)).toHaveText('4');
});

test('REQ-TIP-01 REQ-RUN-13: il tocco la chiude, anche dopo pausa e ripresa; il conto va avanti', async ({
  page,
}) => {
  await home(page);
  await start(page);
  await card(page).click();
  await page.clock.runFor(300);
  await expect(card(page)).toHaveCount(0);
  await expect(count(page)).toHaveText('8');
  await expect(page.locator('main.run')).toBeFocused();
  await button(page, 'Pausa').click();
  await button(page, 'Riprendi').click();
  await page.clock.runFor(1000);
  await expect(count(page)).toHaveText('7');
  await expect(card(page)).toHaveCount(0);
});

test('REQ-TIP-01 REQ-RUN-13: da tastiera, con il fuoco visibile; poi il fuoco non è su BODY', async ({
  page,
}) => {
  await home(page);
  await start(page);
  for (let i = 0; i < 6; i++) {
    if (await card(page).evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press('Tab');
  }
  await expect(card(page)).toBeFocused();
  await expect(card(page)).toHaveCSS('outline-style', 'solid');
  // Se ne va da sola con il fuoco sopra.
  await page.clock.runFor(4500);
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator('main.run')).toBeFocused();
});

for (const how of ['con Invio', 'a tempo']) {
  test(`REQ-TIP-01 REQ-RUN-13: con movimento ridotto il fuoco non finisce su BODY, ${how}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await home(page);
    await start(page);
    await card(page).focus();
    if (how === 'con Invio') await page.keyboard.press('Enter');
    else await page.clock.runFor(4100);
    // Durante l'uscita non si vede e non prende tocchi.
    await expect(card(page)).toHaveCSS('opacity', '0');
    await expect(card(page)).toHaveCSS('pointer-events', 'none');
    await page.clock.runFor(300);
    await expect(card(page)).toHaveCount(0);
    await expect(page.locator('main.run')).toBeFocused();
  });
}

test('REQ-TIP-02 REQ-TIP-03: la partenza da "Vedi esercizi" la conta; spenta dalle Impostazioni resta spenta', async ({
  page,
}) => {
  await home(page);
  await button(page, 'Vedi esercizi').click();
  await page.clock.runFor(600);
  await start(page);
  await expect(card(page)).toContainText(USEFUL_TIPS[0]!.text);
  await expect.poll(async () => (await stored(page))['tipStarts']).toBe(1);

  await page.reload();
  await page.getByRole('button', { name: 'Impostazioni' }).click();
  const toggle = page.getByRole('switch', { name: 'Consigli' });
  await expect(toggle).toBeChecked();
  await toggle.click();
  await expect.poll(async () => (await stored(page))['tips']).toBe(false);
  await page.reload();
  await page.getByRole('button', { name: 'Impostazioni' }).click();
  await expect(toggle).not.toBeChecked();
  await button(page, 'Indietro').click();
  await start(page);
  await expect(card(page)).toHaveCount(0);
  expect((await stored(page))['tipStarts']).toBe(1);
});

/**
 * Che cosa c'è sotto la cartolina: si nasconde lei, con giro e tempo, e si guarda se i punti del
 * suo riquadro hanno un colore solo. Numero, nome, "Dopo" e figura cambierebbero il colore.
 */
async function coveredColors(page: Page) {
  const box = (await card(page).boundingBox())!;
  // Il bordo trasparente vale per il tocco ma non copre.
  box.height -= await card(page).evaluate((el) =>
    parseFloat(getComputedStyle(el).borderBottomWidth),
  );
  const hidden = await page.addStyleTag({
    content: '.tip-card, .run-meta { visibility: hidden !important; }',
  });
  const shot = await page.screenshot({ clip: box });
  await hidden.evaluate((el) => (el as Element).remove());
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [image.width, image.height];
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    const colors = new Set<string>();
    for (let i = 0; i < pixels.length; i += 4) colors.add(pixels.slice(i, i + 3).join());
    return colors.size;
  }, shot.toString('base64'));
}

/** Contrasto WCAG tra testo e fondo della cartolina. */
const contrast = (page: Page) =>
  card(page).evaluate((el) => {
    const context = document.createElement('canvas').getContext('2d')!;
    const light = (color: string) => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const style = getComputedStyle(el);
    const [a, b] = [light(style.color), light(style.backgroundColor)];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });

for (const [width, height] of [
  [360, 640],
  [640, 360],
  [800, 1280],
  [1920, 1080],
] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`REQ-TIP-01 REQ-RUN-13: copre solo giro e tempo, ${width}x${height} ${colorScheme}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await home(page);
      await start(page);
      await page.evaluate(() => document.fonts.ready);
      expect(await contrast(page)).toBeGreaterThanOrEqual(7);
      const box = (await card(page).boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(48);
      expect(box.height).toBeGreaterThanOrEqual(48);
      for (const name of ['Pausa', 'Salta preparazione']) {
        const control = (await button(page, name).boundingBox())!;
        expect(control.y).toBeGreaterThanOrEqual(box.y + box.height);
      }
      // La figura si muove: si guarda in più momenti.
      for (const ms of [0, 700, 700, 700, 700]) {
        await page.clock.runFor(ms);
        expect(await coveredColors(page)).toBe(1);
      }

      // Tutte le 24 frasi: intere e al massimo su due righe.
      for (const { text } of [...USEFUL_TIPS, ...FUNNY_TIPS]) {
        const fit = await card(page).evaluate((el, phrase) => {
          const span = el.querySelector('span')!;
          span.firstChild!.textContent = phrase;
          const range = document.createRange();
          range.selectNodeContents(span.firstChild!);
          const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
          const r = range.getBoundingClientRect();
          const out = el.getBoundingClientRect();
          return {
            lines,
            inside: r.top >= out.top && r.bottom <= out.bottom && r.right <= out.right,
            cut: el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth,
            height: out.height,
          };
        }, text);
        expect(fit.lines, text).toBeLessThanOrEqual(2);
        expect(fit, text).toMatchObject({ inside: true, cut: false, height: box.height });
      }
    });
  }
}
