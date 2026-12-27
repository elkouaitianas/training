/// <reference lib="dom" />
// T-932: file del Coach in una cache propria, con il service worker dell'app attivo.
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { build } from 'vite';
import { COACH_FILES } from '../../src/platform/coach/files';
import type { CoachData, CoachStore } from '../../src/platform/coach';

type Harness = { store: CoachStore; detect: (data: CoachData) => Promise<number> };
declare global {
  interface Window {
    coach: Harness;
  }
}

const TOTAL = Object.values(COACH_FILES).reduce((sum, file) => sum + file.bytes, 0);
const MODEL = COACH_FILES.model.path;

let harness: string;
test.beforeAll(async () => {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    base: '/training/',
    publicDir: false,
    define: { 'process.env.NODE_ENV': '"production"' },
    worker: { format: 'es' },
    build: {
      write: false,
      lib: {
        entry: resolve('tests/e2e/coach-harness/entry.ts'),
        formats: ['iife'],
        name: 'harness',
      },
    },
  });
  const [bundle] = Array.isArray(result) ? result : [result];
  if (!bundle || !('output' in bundle)) throw new Error('Build della prova fallita');
  harness = bundle.output[0].code;
});

/**
 * Serve `dist/`. `damaged`: il file del modello arriva con un byte diverso. `publish()` simula
 * una versione nuova dell'app, come in `offline.spec.ts`.
 */
async function serveBuild() {
  const state = { damaged: false, updated: false, coach: [] as string[] };
  const types: Record<string, string> = {
    '.css': 'text/css',
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.png': 'image/png',
    '.wasm': 'application/wasm',
    '.webmanifest': 'application/manifest+json',
    '.woff2': 'font/woff2',
  };
  const change = (text: string, from: RegExp, to: string) => {
    if (!from.test(text)) throw new Error(`Testo non trovato: ${from}`);
    return text.replace(from, to);
  };
  const read = async (file: string) => {
    const body = await readFile(`dist/${file}`);
    if (state.damaged && file === `coach/${MODEL}`) body[0] = body[0]! ^ 1;
    if (state.updated && file === 'index.html') {
      return change(body.toString(), /<title>Home Workout/, '<title>Home Workout v2');
    }
    if (state.updated && file === 'sw.js') {
      return change(body.toString(), /(url:"index\.html",revision:")\w+/, '$1v2');
    }
    return body;
  };
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url!, 'http://localhost');
    const file = pathname.replace(/^\/training\//, '') || 'index.html';
    if (file.startsWith('coach/')) state.coach.push(file.slice('coach/'.length));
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
  await new Promise<void>((done) => server.listen(0, 'localhost', done));
  return {
    state,
    url: `http://localhost:${(server.address() as AddressInfo).port}/training/`,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

/** Apre l'app controllata dal suo service worker e le aggiunge il codice di prova. */
async function open(page: Page, url: string) {
  await page.goto(url);
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await inject(page);
}

async function inject(page: Page) {
  await page.reload();
  await expect(page.getByRole('button', { name: 'Storico' })).toBeVisible();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.addScriptTag({ content: harness });
}

const state = (page: Page) => page.evaluate(() => window.coach.store.state());
const download = (page: Page) =>
  page.evaluate(async () => {
    const progress: number[] = [];
    try {
      await window.coach.store.download((received) => progress.push(received));
      return { error: null, progress };
    } catch (error) {
      return { error: (error as { kind?: string }).kind ?? String(error), progress };
    }
  });
const detect = (page: Page) =>
  page.evaluate(async () => window.coach.detect((await window.coach.store.read())!));

/** Percorsi in tutte le cache, divisi tra precache dell'app e Coach. */
const cached = (page: Page) =>
  page.evaluate(async () => {
    const app: string[] = [];
    const coach: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) {
        (name.startsWith('coach-') ? coach : app).push(new URL(request.url).pathname);
      }
    }
    return { app: app.sort(), coach: coach.sort() };
  });

test('REQ-DATA-01: il Coach si scarica una volta sola e il rilevamento parte senza rete', async ({
  page,
}) => {
  test.slow();
  const site = await serveBuild();
  const urls: string[] = [];
  page.context().on('request', (request) => urls.push(request.url()));
  try {
    await open(page, site.url);
    // Chi non accende il Coach non scarica niente.
    expect(await state(page)).toBe('absent');
    expect((await cached(page)).coach).toEqual([]);
    expect(site.state.coach).toEqual([]);

    const { error, progress } = await download(page);
    expect(error).toBeNull();
    expect(progress.length).toBeGreaterThan(3);
    expect(progress).toEqual([...progress].sort((a, b) => a - b));
    expect(progress.at(-1)).toBe(TOTAL);
    expect(await state(page)).toBe('ready');
    expect(site.state.coach).toEqual(Object.values(COACH_FILES).map((file) => file.path));

    // Sul sito ci sono gli stessi byte dichiarati, e il precache non li tocca.
    expect((await readdir('dist/coach')).sort()).toEqual(
      Object.values(COACH_FILES)
        .map((file) => file.path)
        .sort(),
    );
    for (const file of Object.values(COACH_FILES)) {
      const data = await readFile(`dist/coach/${file.path}`);
      expect(createHash('sha256').update(data).digest('hex')).toBe(file.sha256);
    }
    const paths = await cached(page);
    expect(paths.app.length).toBeGreaterThan(0);
    expect(paths.app.filter((path) => path.includes('/coach/'))).toEqual([]);

    // Senza rete: il server è spento, non solo il browser "offline".
    site.close();
    await page.context().setOffline(true);
    await inject(page);
    expect(await state(page)).toBe('ready');
    expect(await detect(page)).toBe(0);

    const { origin } = new URL(site.url);
    expect(urls.filter((url) => !url.startsWith(origin) && !/^(blob|data):/.test(url))).toEqual([]);
  } finally {
    site.close();
  }
});

test('REQ-DATA-01: un file danneggiato si riconosce e si riscarica da solo', async ({ page }) => {
  test.slow();
  const site = await serveBuild();
  try {
    await open(page, site.url);

    // Danneggiato durante lo scaricamento: niente "pronto".
    site.state.damaged = true;
    expect((await download(page)).error).toBe('damaged');
    expect(await state(page)).toBe('absent');

    // Restano i due file buoni: si riscarica solo il modello.
    site.state.damaged = false;
    site.state.coach.length = 0;
    expect((await download(page)).error).toBeNull();
    expect(site.state.coach).toEqual([MODEL]);

    // Danneggiato dopo, nella cache.
    await page.evaluate(async (model) => {
      for (const name of await caches.keys()) {
        if (!name.startsWith('coach-')) continue;
        const cache = await caches.open(name);
        for (const request of await cache.keys()) {
          if (request.url.endsWith(model)) await cache.put(request, new Response('rotto'));
        }
      }
    }, MODEL);
    const read = await page.evaluate(() =>
      window.coach.store.read().then(
        () => 'letto',
        (error: { kind: string }) => error.kind,
      ),
    );
    expect(read).toBe('damaged');
    expect(await state(page)).toBe('absent');
    site.state.coach.length = 0;
    expect((await download(page)).error).toBeNull();
    expect(site.state.coach).toEqual([MODEL]);
    expect(await detect(page)).toBe(0);
  } finally {
    site.close();
  }
});

test('REQ-DATA-01: un aggiornamento dell’app non cancella il Coach', async ({ page, context }) => {
  test.slow();
  const site = await serveBuild();
  try {
    await open(page, site.url);
    expect((await download(page)).error).toBeNull();
    const before = (await cached(page)).coach;

    site.state.updated = true;
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration();
          await registration!.update();
          return registration!.waiting?.state;
        }),
      )
      .toBe('installed');
    await page.close();
    // La versione nuova si attiva dopo la chiusura, come in `offline.spec.ts`.
    let reopened!: Page;
    await expect(async () => {
      reopened = await context.newPage();
      try {
        await reopened.goto(site.url);
        await expect(reopened).toHaveTitle('Home Workout v2', { timeout: 500 });
      } catch (error) {
        await reopened.close();
        throw error;
      }
    }).toPass();

    await reopened.addScriptTag({ content: harness });
    site.state.coach.length = 0;
    expect((await cached(reopened)).coach).toEqual(before);
    expect(await state(reopened)).toBe('ready');
    expect(await detect(reopened)).toBe(0);
    expect(site.state.coach).toEqual([]);

    await reopened.evaluate(() => window.coach.store.remove());
    expect(await state(reopened)).toBe('absent');
    expect((await cached(reopened)).coach).toEqual([]);
  } finally {
    site.close();
  }
});
