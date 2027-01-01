/// <reference lib="dom" />
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page) {
  await page.getByRole('button', { name: 'Impostazioni' }).click();
  await expect(page.getByRole('switch')).toHaveCount(4);
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const toggle = (page: Page, name: string) => page.getByRole('switch', { name });

/** Impostazioni e storico, letti da IndexedDB. */
const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<unknown[]>((resolve, reject) => {
        const request = indexedDB.open('home-workout');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const transaction = request.result.transaction(['settings', 'history']);
          const rows = ['settings', 'history'].map((name) =>
            transaction.objectStore(name).getAll(),
          );
          transaction.oncomplete = () => {
            request.result.close();
            resolve(rows.map((row) => row.result));
          };
        };
      }),
  );

async function exportFile(page: Page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Esporta backup').click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^home-workout-backup-\d{4}-\d{2}-\d{2}\.json$/);
  return readFile(await download.path(), 'utf8');
}

async function importFile(page: Page, text: string) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    button(page, 'Importa backup').click(),
  ]);
  await chooser.setFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  });
  await button(page, 'Sì, importa').click();
}

test('REQ-SET-01 / REQ-UI-01 / REQ-AUD-04: le scelte restano dopo il ricaricamento', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./');
  await open(page);
  const screenColor = page.locator('main');
  await expect(screenColor).toHaveCSS('background-color', 'rgb(10, 18, 48)');
  await button(page, 'Chiaro').click();
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  await expect(screenColor).toHaveCSS('background-color', 'rgb(223, 231, 251)');
  await toggle(page, 'Suoni').click();
  await expect(toggle(page, 'Suoni')).not.toBeChecked();
  await expect
    .poll(async () => JSON.stringify((await stored(page))[0]))
    .toContain('{"key":"sound","value":false}');

  await page.reload();
  // Il tema salvato vale già dalla home.
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  await open(page);
  await expect(button(page, 'Chiaro')).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle(page, 'Suoni')).not.toBeChecked();
  await expect(toggle(page, 'Voce')).toBeChecked();
  await expect(toggle(page, 'Vibrazione')).toBeChecked();
});

test('REQ-DATA-02: esporta e reimporta, dati identici', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./');
  // Una voce di storico vera: un minuto di allenamento, poi un ricaricamento.
  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await page.locator('.all-row').first().click();
  await button(page, 'Inizia').click();
  await expect(page.locator('main.run')).toBeVisible();
  await page.clock.runFor(61_000);
  await expect.poll(async () => ((await stored(page))[1] as unknown[]).length).toBe(1);
  await page.goto('./');
  await page.reload();
  await open(page);
  await button(page, 'Scuro').click();
  await toggle(page, 'Voce').click();
  await expect
    .poll(async () => JSON.stringify((await stored(page))[0]))
    .toContain('{"key":"voice","value":false}');
  const first = JSON.parse(await exportFile(page)) as Record<string, unknown>;
  expect(first['history']).toHaveLength(1);

  await button(page, 'Chiaro').click();
  await toggle(page, 'Voce').click();
  await importFile(page, 'non è JSON');
  await expect(page.getByRole('alert')).toHaveText('Il file non è un JSON valido.');
  await expect(button(page, 'Chiaro')).toHaveAttribute('aria-pressed', 'true');

  await importFile(page, JSON.stringify(first));
  await expect(page.getByRole('status')).toHaveText('Backup importato.');
  await expect(button(page, 'Scuro')).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle(page, 'Voce')).not.toBeChecked();
  const second = JSON.parse(await exportFile(page)) as Record<string, unknown>;
  expect({ ...second, exportedAt: first['exportedAt'] }).toEqual(first);
});

test('REQ-UI-01 / REQ-UI-02: controlli almeno 48x48 nelle viste piccole', async ({ page }) => {
  for (const [width, height] of [
    [360, 640],
    [640, 360],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('./');
    await open(page);
    for (const control of await page.locator('button').all()) {
      const box = (await control.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(48);
      expect(box.height).toBeGreaterThanOrEqual(48);
    }
    expect(await page.evaluate(() => document.querySelector('main')!.scrollWidth)).toBe(width);
  }
});

test('REQ-UI-02 / REQ-NFR-05: il pallino è a sinistra se spento, a destra se acceso', async ({
  page,
}) => {
  await page.goto('./');
  await open(page);
  // Spazio a sinistra del pallino dentro la pista.
  const offset = () =>
    toggle(page, 'Suoni')
      .locator('i')
      .evaluate((el) => getComputedStyle(el, '::after').marginLeft);
  await expect.poll(offset).toBe('24px');
  await toggle(page, 'Suoni').click();
  await expect(toggle(page, 'Suoni')).not.toBeChecked();
  await expect.poll(offset).toBe('0px');
});

test('REQ-DATA-02 / REQ-NFR-05: dopo Annulla o "Sì, importa" il fuoco torna su "Importa backup"', async ({
  page,
}) => {
  await page.goto('./');
  await open(page);
  const text = await exportFile(page);
  for (const answer of ['Annulla', 'Sì, importa']) {
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      button(page, 'Importa backup').press('Enter'),
    ]);
    await chooser.setFiles({
      name: 'b.json',
      mimeType: 'application/json',
      buffer: Buffer.from(text),
    });
    await button(page, answer).press('Enter');
    await expect(button(page, answer)).toBeHidden();
    await expect(button(page, 'Importa backup')).toBeFocused();
  }
  await expect(page.getByRole('status')).toHaveText('Backup importato.');
  await expect(button(page, 'Importa backup')).toBeFocused();
});

/** Contrasto WCAG tra due colori, anche con trasparenza, sopra lo sfondo della pagina. */
function ratios(page: Page) {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const paint = (...colors: string[]) => {
      for (const color of colors) {
        canvas.fillStyle = color;
        canvas.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const page = getComputedStyle(document.querySelector('main')!).backgroundColor;
    const clear = 'rgba(0, 0, 0, 0)';
    const texts = [...document.querySelectorAll('main h1, main h2, main button')].map((el) => {
      const style = getComputedStyle(el);
      const background = style.backgroundColor === clear ? [page] : [page, style.backgroundColor];
      return ratio(paint(...background, style.color), paint(...background));
    });
    // Pista contro lo sfondo e pallino contro la pista.
    const switches = [...document.querySelectorAll('[role="switch"] i')].flatMap((el) => {
      const track = getComputedStyle(el).backgroundColor;
      const knob = getComputedStyle(el, '::after').backgroundColor;
      return [
        ratio(paint(page, track), paint(page)),
        ratio(paint(page, track, knob), paint(page, track)),
      ];
    });
    return { texts, switches };
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`REQ-UI-01 / REQ-UI-02 / REQ-NFR-05: contrasti e fuoco, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('./');
    await open(page);
    await toggle(page, 'Voce').click();
    await expect(toggle(page, 'Voce')).not.toBeChecked();
    await expect
      .poll(async () => JSON.stringify((await stored(page))[0]))
      .toContain('{"key":"voice","value":false}');
    // Ripartire dalla pagina nuova: il primo Tab va sul primo controllo.
    await page.reload();
    await open(page);
    await expect(toggle(page, 'Voce')).not.toBeChecked();
    const { texts, switches } = await ratios(page);
    for (const value of texts) expect(value).toBeGreaterThanOrEqual(7);
    for (const value of switches) expect(value).toBeGreaterThanOrEqual(3);
    // Il fuoco da tastiera si vede su ogni controllo.
    for (const control of await page.locator('main button').all()) {
      await page.keyboard.press('Tab');
      await expect(control).toBeFocused();
      await expect(control).toHaveCSS('outline-style', 'solid');
      await expect(control).toHaveCSS('outline-width', '3px');
    }
  });
}

test('REQ-AUD-06 / REQ-SET-01 / REQ-DATA-02: il conto scelto resta dopo il ricaricamento ed è nel backup', async ({
  page,
}) => {
  await page.goto('./');
  await open(page);
  // Chi aggiorna l’app parte da Ultime tre.
  await expect(button(page, 'Ultime tre')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Conta').click();
  await expect
    .poll(async () => JSON.stringify((await stored(page))[0]))
    .toContain('{"key":"rhythm","value":"count"}');
  await page.reload();
  await open(page);
  await expect(button(page, 'Conta')).toHaveAttribute('aria-pressed', 'true');

  const backup = await exportFile(page);
  expect(JSON.parse(backup).settings.rhythm).toBe('count');
  const old = JSON.parse(backup);
  delete old.settings.rhythm;
  await importFile(page, JSON.stringify(old));
  await expect(page.getByText('Backup importato.')).toBeVisible();
  await expect(button(page, 'Ultime tre')).toHaveAttribute('aria-pressed', 'true');
  // Un backup con un suono tolto si importa ancora.
  await button(page, 'Come prima').click();
  old.settings.rhythm = 'breath';
  await importFile(page, JSON.stringify(old));
  await expect(button(page, 'Ultime tre')).toHaveAttribute('aria-pressed', 'true');
  await importFile(page, backup);
  await expect(button(page, 'Conta')).toHaveAttribute('aria-pressed', 'true');
});

test('REQ-AUD-06 / REQ-SET-01: il conto da tastiera, con nome e spiegazione, senza tagli a 320x568', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./');
  await open(page);
  const group = page.getByRole('group', { name: 'Conto delle ripetizioni' });
  await expect(group.getByRole('button')).toHaveCount(3);
  await group.getByRole('button', { name: 'Conta' }).focus();
  await page.keyboard.press('Enter');
  await expect(group.getByRole('button', { name: 'Conta' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(group.getByRole('button', { name: 'Conta' })).toHaveAccessibleDescription(
    /tutte le ripetizioni/,
  );
  for (const part of await group.locator('button, p').all()) {
    const box = await part.evaluate((el) => ({
      cut: el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
      right: el.getBoundingClientRect().right,
      height: el.getBoundingClientRect().height,
      button: el.tagName === 'BUTTON',
    }));
    expect(box.cut).toBe(false);
    expect(box.right).toBeLessThanOrEqual(320);
    if (box.button) expect(box.height).toBeGreaterThanOrEqual(48);
  }
});
