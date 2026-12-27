/// <reference lib="dom" />
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/** Attende il service worker attivo: a quel punto il precache è completo. */
const installed = (page: Page) =>
  page.evaluate(async () => void (await navigator.serviceWorker.ready));

/**
 * File della build, tranne il service worker, la libreria che lo fa funzionare e i file del
 * Coach, che si scaricano solo se lo si accende (T-932, `coach.spec.ts`).
 */
const builtFiles = async () =>
  (await readdir('dist', { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile() && !/^(sw|workbox-.+)\.js$/.test(entry.name))
    .map((entry) => `${entry.parentPath}/${entry.name}`.replace(/^dist\//, '/training/'))
    .filter((path) => !path.startsWith('/training/coach/'))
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
    const loaded = await document.fonts.load('900 16px "Schibsted Grotesk"');
    return loaded.length;
  });
  expect(fonts).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await page.locator('.all-row', { hasText: 'Corpo intero rapido' }).click();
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

test('REQ-NFR-01: senza rete si aprono anche gli indirizzi con query string', async ({ page }) => {
  await page.goto('./');
  await installed(page);
  await page.context().setOffline(true);

  await page.goto('./?x=1');
  await expect(page.getByRole('button', { name: 'Storico' })).toBeVisible();
  await page.goto('./?fixture=session');
  await expect(page.getByRole('button', { name: 'Inizia' })).toBeVisible();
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
  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await page.locator('.all-row').first().click();
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('main.run')).toBeVisible();

  const { origin } = new URL(baseURL!);
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.filter((url) => new URL(url).origin !== origin && !url.startsWith('data:'))).toEqual(
    [],
  );
});

test('REQ-NFR-01: manifest installabile con icone delle dimensioni dichiarate', async ({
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
  const favicon = page.locator('link[rel="icon"]');
  await expect(favicon).toHaveAttribute('type', 'image/png');
  await expect(favicon).toHaveAttribute('href', '/training/favicon-48.png');
  const images = [
    ...manifest.icons.map((icon) => ({ ...icon, url: new URL(icon.src, response.url()).href })),
    {
      url: new URL((await favicon.getAttribute('href'))!, page.url()).href,
      sizes: (await favicon.getAttribute('sizes'))!,
      purpose: undefined,
    },
  ];
  for (const icon of images) {
    expect(new URL(icon.url).pathname).toMatch(/^\/training\//);
    const image = await page.request.get(icon.url);
    expect(image.ok()).toBe(true);
    const png = await image.body();
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    // Larghezza e altezza nell'intestazione IHDR.
    expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(icon.sizes);
    if (icon.purpose !== 'maskable') continue;
    // Senza trasparenza: colore RGB senza canale alfa e senza blocco `tRNS`.
    expect([png[25], png.includes('tRNS')]).toEqual([2, false]);
    // Il disegno (ciano e bianco: verde alto) sta nel cerchio di raggio 40%; lo sfondo è più scuro.
    const drawing = await page.evaluate(async (url) => {
      const picture = new Image();
      picture.src = url;
      await picture.decode();
      const { width, height } = picture;
      const context = new OffscreenCanvas(width, height).getContext('2d')!;
      context.drawImage(picture, 0, 0);
      const { data } = context.getImageData(0, 0, width, height);
      let pixels = 0;
      let radius = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 1]! <= 130) continue;
        pixels++;
        const x = ((i / 4) % width) + 0.5 - width / 2;
        const y = Math.floor(i / 4 / width) + 0.5 - height / 2;
        radius = Math.max(radius, Math.hypot(x, y) / width);
      }
      return { share: pixels / (width * height), radius };
    }, icon.url);
    expect(drawing.share).toBeGreaterThan(0.05);
    expect(drawing.radius).toBeLessThanOrEqual(0.4);
  }

  // Anche senza rete.
  await installed(page);
  await page.context().setOffline(true);
  await page.reload();
  for (const { url } of images) {
    const size = await page.evaluate(async (url) => (await (await fetch(url)).blob()).size, url);
    expect(size).toBeGreaterThan(0);
  }
});

/**
 * Serve `dist/` senza modificarlo. `publish()` simula una versione nuova: cambia il titolo di
 * index.html e la sua revisione in sw.js.
 */
async function serveBuild() {
  let updated = false;
  const types: Record<string, string> = {
    '.css': 'text/css',
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json',
    '.woff2': 'font/woff2',
  };
  const change = (text: string, from: RegExp, to: string) => {
    if (!from.test(text)) throw new Error(`Testo non trovato: ${from}`);
    return text.replace(from, to);
  };
  const read = async (file: string) => {
    const body = await readFile(`dist/${file}`);
    if (updated && file === 'index.html') {
      return change(body.toString(), /<title>Home Workout/, '<title>Home Workout v2');
    }
    if (updated && file === 'sw.js') {
      return change(body.toString(), /(url:"index\.html",revision:")\w+/, '$1v2');
    }
    return body;
  };
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url!, 'http://localhost');
    const file = pathname.replace(/^\/training\//, '') || 'index.html';
    read(file).then(
      (body) => {
        response.writeHead(200, {
          'Content-Type': types[extname(file)] ?? 'application/octet-stream',
          'Cache-Control': 'no-cache',
        });
        response.end(body);
      },
      () => response.writeHead(404).end(),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}/training/`,
    publish: () => void (updated = true),
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

test('REQ-NFR-01: la nuova versione non interrompe l’allenamento e si attiva alla riapertura', async ({
  page,
  context,
}) => {
  const site = await serveBuild();
  try {
    await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
    await page.goto(site.url);
    await installed(page);
    // Il primo caricamento non è controllato dal service worker: ricarica.
    await page.reload();
    await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
    await page.locator('.all-row', { hasText: 'Corpo intero rapido' }).click();
    await page.getByRole('button', { name: 'Inizia' }).click();
    await expect(page.locator('main.run')).toBeVisible();
    // Il segno sparisce se la pagina si ricarica.
    await page.evaluate(() => void (document.body.dataset['aperta'] = 'si'));

    site.publish();
    const waiting = () =>
      page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        await registration!.update();
        return registration!.waiting?.state;
      });
    await expect.poll(waiting).toBe('installed');

    const meta = page.locator('.l-empty .run-meta');
    const before = await meta.textContent();
    await page.clock.fastForward(30_000);
    await expect(meta).not.toHaveText(before!);
    expect(await waiting()).toBe('installed');
    await expect(page.locator('body')).toHaveAttribute('data-aperta', 'si');
    await expect(page.locator('main.run')).toBeVisible();
    await expect(page).toHaveTitle('Home Workout');

    // Chiude l'app e la riapre. L'attivazione segue la chiusura: riprova senza attese fisse.
    await page.close();
    await expect(async () => {
      const reopened = await context.newPage();
      try {
        await reopened.goto(site.url);
        await expect(reopened).toHaveTitle('Home Workout v2', { timeout: 500 });
      } finally {
        await reopened.close();
      }
    }).toPass();
  } finally {
    site.close();
  }
});
