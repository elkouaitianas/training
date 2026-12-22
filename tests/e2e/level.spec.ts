/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

const SIZES = [
  [360, 640],
  [640, 360],
  [800, 1280],
] as const;

/** Colori dei pixel di un ritaglio della pagina: una riga per volta, dall'alto. */
async function pixels(page: Page, clip: { x: number; y: number; width: number; height: number }) {
  const png = (await page.screenshot({ clip, scale: 'css' })).toString('base64');
  return page.evaluate(async (data) => {
    const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
    const image = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const { data: rgba } = context.getImageData(0, 0, image.width, image.height);
    return Array.from({ length: rgba.length / 4 }, (_, i) =>
      [...rgba.slice(i * 4, i * 4 + 3)].map((c) => c.toString(16).padStart(2, '0')).join(''),
    );
  }, png);
}

const pixel = async (page: Page, x: number, y: number) =>
  (await pixels(page, { x, y, width: 1, height: 1 }))[0];

for (const [width, height] of SIZES) {
  test(`REQ-RUN-18: a ${width}×${height} il pieno è alto quanto value, ± 1%`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme: 'light' });
    for (const value of [0, 0.25, 0.5, 0.8, 1]) {
      await page.goto(`./?fixture=level&value=${value}`);
      await expect(page.locator('.l-full')).toBeAttached();
      // Una colonna di un pixel sul bordo sinistro, dove c'è solo lo sfondo.
      const column = await pixels(page, { x: 2, y: 0, width: 1, height });
      const full = column.filter((color) => color === '1d3fbf').length;
      expect(Math.abs(full / height - value)).toBeLessThanOrEqual(0.01);
      // Il pieno sale dal basso, senza interruzioni.
      expect(column).toEqual([
        ...Array<string>(height - full).fill('dfe7fb'),
        ...Array<string>(full).fill('1d3fbf'),
      ]);
    }
  });
}

test('REQ-RUN-18: il livello si muove anche con "riduci animazioni"', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./?fixture=level&animate');
  const clip = () => page.locator('.l-full').evaluate((el) => (el as HTMLElement).style.clipPath);
  const first = await clip();
  await expect.poll(clip).not.toBe(first);
});

test('REQ-NFR-05: un pulsante coperto dal colore si tocca, una volta sola', async ({ page }) => {
  await page.goto('./?fixture=level&value=1');
  const pause = page.getByRole('button', { name: 'Pausa' });
  await expect(pause).toHaveCount(1);
  const box = (await pause.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(48);
  expect(box.height).toBeGreaterThanOrEqual(48);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  // Il conteggio compare in entrambi gli strati.
  await expect(page.locator('output')).toHaveText(['Tocchi: 1', 'Tocchi: 1']);
  await expect(page.locator('[data-l-focus]')).toHaveCount(0);
});

for (const [value, ink, background] of [
  [1, 'ffffff', '1d3fbf'],
  [0, '0d1b4c', 'dfe7fb'],
] as const) {
  test(`REQ-NFR-05: con value ${value} il contorno del fuoco si vede`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(`./?fixture=level&value=${value}`);
    const pause = page.getByRole('button', { name: 'Pausa' });
    const box = (await pause.boundingBox())!;
    // Il contorno di 3 px sta a 3 px dal pulsante.
    const x = Math.round(box.x + box.width / 2);
    const y = Math.floor(box.y) - 5;
    expect(await pixel(page, x, y)).toBe(background);

    await page.keyboard.press('Tab');
    await expect(pause).toBeFocused();
    expect(await pixel(page, x, y)).toBe(ink);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Salta' })).toBeFocused();
    expect(await pixel(page, x, y)).toBe(background);
    // Lo strato sopra è inerte: dopo l'ultimo pulsante il fuoco non ci entra.
    await page.keyboard.press('Tab');
    await expect(page.locator('.l-full :focus')).toHaveCount(0);
    await expect(page.locator('[data-l-focus]')).toHaveCount(0);
  });
}

test('REQ-RUN-18: un figlio con z-index resta sotto il colore', async ({ page }) => {
  await page.goto('./?fixture=level&value=1');
  const pause = page.locator('.l-empty button').first();
  await pause.evaluate((el) => {
    el.style.cssText += ';position:relative;z-index:5;background:#ff00ff';
  });
  const box = (await pause.boundingBox())!;
  expect(await pixel(page, Math.round(box.x) + 20, Math.round(box.y) + 8)).toBe('ffd23f');
});

test('REQ-UI-01: il vuoto segue il tema, il pieno no', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./?fixture=level&tone=rest');
  const empty = page.locator('.l-empty');
  const full = page.locator('.l-full');
  const check = async (background: string) => {
    await expect(empty).toHaveCSS('background-color', background);
    await expect(full).toHaveCSS('background-color', 'rgb(143, 51, 19)');
  };
  await check('rgb(255, 227, 216)');
  await page.emulateMedia({ colorScheme: 'dark' });
  await check('rgb(42, 15, 6)');
  // La scelta esplicita vince sul sistema.
  await page.locator('html').evaluate((el) => el.setAttribute('data-theme', 'light'));
  await check('rgb(255, 227, 216)');
});

test('REQ-NFR-01: senza rete si carica Schibsted Grotesk', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.context().setOffline(true);
  await page.goto('./?fixture=level');
  await expect(page.locator('.l-empty')).toHaveCSS('font-family', /^"Schibsted Grotesk"/);
  const faces = await page.evaluate(async () => {
    const loaded = await document.fonts.load('900 16px "Schibsted Grotesk"', '123');
    return loaded.map((face) => [face.status, face.weight]);
  });
  expect(faces).toEqual([['loaded', '400 900']]);
});

test('REQ-RUN-13: con contenuto più alto dello schermo il Livello non cresce', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./?fixture=reps');
  await page.locator('.run-namebox').evaluateAll((boxes) => {
    for (const box of boxes) box.insertAdjacentHTML('beforeend', '<p style="height:2000px">x</p>');
  });
  for (const selector of ['.level', '.l-empty', '.l-full']) {
    expect((await page.locator(selector).boundingBox())!.height).toBe(640);
  }
});
