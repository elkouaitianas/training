/// <reference lib="dom" />
import { readdir, readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

/** Attende il service worker attivo: a quel punto il precache è completo. */
const installed = (page: Page) =>
  page.evaluate(async () => void (await navigator.serviceWorker.ready));

/** File della build, tranne il service worker e la libreria che lo fa funzionare. */
const builtFiles = async () =>
  (await readdir('dist', { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile() && !/^(sw|workbox-.+)\.js$/.test(entry.name))
    .map((entry) => `${entry.parentPath}/${entry.name}`.replace(/^dist\//, '/training/'))
    .sort();

test('REQ-NFR-01, REQ-DATA-01: senza rete un workout completo finisce nello storico', async ({
  page,
}) => {
  test.slow();
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./');
  await installed(page);

  // Precache di tutta la build.
  const cached = await page.evaluate(async () => {
    const paths: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) {
        paths.push(new URL(request.url).pathname);
      }
    }
    return paths.sort();
  });
  expect(cached).toEqual(await builtFiles());

  await page.context().setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Storico' })).toBeVisible();
  const fonts = await page.evaluate(async () => {
    const loaded = await document.fonts.load('900 16px "Big Shoulders Display"');
    return loaded.length;
  });
  expect(fonts).toBeGreaterThan(0);

  await page.locator('.card', { hasText: 'Corpo intero rapido' }).click();
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('main.run')).toBeVisible();
  // Ripetizioni, tempi e riposi avanzano da soli: basta far passare il tempo.
  const done = page.getByRole('heading', { name: 'Allenamento completato' });
  await expect(async () => {
    await page.clock.fastForward(5_000);
    await expect(done).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 80_000, intervals: [0] });
  await page.getByRole('button', { name: 'Fine' }).click();

  await page.reload();
  await page.getByRole('button', { name: 'Storico' }).click();
  const entry = page.getByRole('listitem');
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText('Corpo intero rapido');
  await expect(entry).not.toContainText('Interrotto');
});

test('REQ-DATA-01: nessuna richiesta verso host esterni', async ({ page, baseURL }) => {
  const urls: string[] = [];
  page.context().on('request', (request) => urls.push(request.url()));
  await page.goto('./');
  await installed(page);
  await page.reload();
  await page.getByRole('button', { name: 'Storico' }).click();
  await page.goBack();
  await page.getByRole('button', { name: 'Impostazioni' }).click();
  await page.goBack();
  await page.locator('.card').first().click();
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('main.run')).toBeVisible();

  const { origin } = new URL(baseURL!);
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.filter((url) => new URL(url).origin !== origin && !url.startsWith('data:'))).toEqual(
    [],
  );
});

test('REQ-NFR-03: manifest installabile con icone delle dimensioni dichiarate', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const response = await page.request.get(href!);
  const manifest = (await response.json()) as Record<string, string> & {
    icons: { src: string; sizes: string; purpose?: string }[];
  };
  expect(manifest).toMatchObject({
    name: 'Home Workout',
    short_name: 'Workout',
    lang: 'it',
    display: 'standalone',
    orientation: 'any',
    start_url: '/training/',
    scope: '/training/',
  });

  // I colori sono lo sfondo del tema scuro.
  const background = await page
    .locator('html')
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  const rgb = (hex: string) => `rgb(${[...Buffer.from(hex.slice(1), 'hex')].join(', ')})`;
  expect(rgb(manifest['theme_color']!)).toBe(background);
  expect(rgb(manifest['background_color']!)).toBe(background);

  expect(manifest.icons.map((icon) => [icon.sizes, icon.purpose ?? 'any'])).toEqual([
    ['192x192', 'any'],
    ['512x512', 'any'],
    ['512x512', 'maskable'],
  ]);
  for (const icon of manifest.icons) {
    const image = await page.request.get(new URL(icon.src, response.url()).href);
    const png = await image.body();
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    // Larghezza e altezza nell'intestazione IHDR.
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes);
  }
});

test('la nuova versione non si attiva mentre l’app è aperta', async () => {
  const worker = await readFile('dist/sw.js', 'utf8');
  // Solo su messaggio esplicito (che l'app non manda): niente attivazione immediata.
  expect(worker).not.toContain('clientsClaim');
  expect(worker.match(/skipWaiting\(\)/g)).toHaveLength(1);
  expect(worker).toContain('"SKIP_WAITING"===');
});
