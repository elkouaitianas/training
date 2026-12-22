/// <reference lib="dom" />
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page) {
  await page.getByRole('button', { name: 'Impostazioni' }).click();
  await expect(page.getByRole('switch')).toHaveCount(3);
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
  await button(page, 'Chiaro').click();
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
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
  await page.goto('./');
  // Una voce di storico vera: avvia un allenamento e torna alla home con un ricaricamento.
  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await page.locator('.all-row').first().click();
  await button(page, 'Inizia').click();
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
