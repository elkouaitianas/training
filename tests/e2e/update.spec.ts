/// <reference lib="dom" />
// T-933: "Nuova versione: Aggiorna", con due build vere dell'app servite una dopo l'altra.
import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

let temp: string;
/** La versione nuova: la build dell'app con un segno nel suo codice. */
let second: string;
/** La pagina di prova del Coach: stesso scope del service worker. */
let lab: string;

/** Vite ammette una sola build per progetto alla volta: gli altri processi aspettano il turno. */
const build = (config: string, out: string) =>
  expect(() =>
    execFileSync(
      process.execPath,
      ['node_modules/vite/bin/vite.js', 'build', '--config', config, '--outDir', out],
      { stdio: 'pipe' },
    ),
  ).toPass({ timeout: 180_000, intervals: [1000, 2000] });

test.beforeAll(async () => {
  test.setTimeout(400_000);
  temp = await mkdtemp(join(tmpdir(), 'update-'));
  second = join(temp, 'second');
  lab = join(temp, 'lab');
  const config = join(temp, 'second.config.mjs');
  await writeFile(
    config,
    `import base from ${JSON.stringify(resolve('vite.config.ts'))};
export default { ...base, root: ${JSON.stringify(resolve('.'))}, plugins: [...base.plugins, {
  name: 'seconda-versione',
  transform: (code, id) => id.endsWith('/src/main.tsx')
    ? code + "\\ndocument.documentElement.dataset.build = 'due';" : null,
}] };
`,
  );
  await build(config, second);
  await build('tools/coach-lab/vite.config.ts', lab);
});

test.afterAll(async () => {
  await rm(temp, { recursive: true, force: true });
});

/** Serve la build di Playwright; `publish()` mette al suo posto la seconda, come un rilascio. */
async function serve() {
  let root = 'dist';
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url!, 'http://localhost');
    const path = pathname.replace(/^\/training\//, '');
    const inLab = path.startsWith('coach-lab/');
    const name = (inLab ? path.slice('coach-lab/'.length) : path) || 'index.html';
    readFile(join(inLab ? lab : root, name)).then(
      (body) => {
        response.writeHead(200, {
          'Content-Type': TYPES[extname(name)] ?? 'application/octet-stream',
          'Cache-Control': 'no-cache',
        });
        response.end(body);
      },
      () => response.writeHead(404).end(),
    );
  });
  await new Promise<void>((done) => server.listen(0, 'localhost', done));
  return {
    url: `http://localhost:${(server.address() as AddressInfo).port}/training/`,
    publish: () => void (root = second),
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const notice = (page: Page) => page.locator('.l-empty .home-update');
const action = (page: Page) => button(page, 'Aggiorna');
const version = (page: Page) => page.locator('html');
const running = (page: Page) => page.locator('main.run');

/** Apre l'app e aspetta che il service worker la controlli. */
async function open(page: Page, url: string) {
  await page.goto(url);
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.reload();
  await expect(button(page, 'Storico')).toBeVisible();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

/** Il ritorno in primo piano: il browser manda questo evento. */
const foreground = (page: Page) =>
  page.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')));

const waiting = (page: Page) =>
  page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state);

/** Segna il documento: il segno sparisce se la pagina si ricarica. */
const mark = (page: Page) => page.evaluate(() => void (document.body.dataset['aperta'] = 'si'));
const marked = (page: Page) => expect(page.locator('body')).toHaveAttribute('data-aperta', 'si');

/** I file con hash presenti nella cache. */
const cachedAssets = (page: Page) =>
  page.evaluate(async () => {
    const names: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) {
        const { pathname } = new URL(request.url);
        if (pathname.includes('/assets/')) names.push(pathname.split('/').at(-1)!);
      }
    }
    return names.sort();
  });

const SIZES = [
  [360, 640],
  [412, 915],
  [320, 568],
  [640, 360],
  [568, 260],
  [480, 320],
  [360, 320],
  [340, 320],
  [375, 320],
  [400, 349],
  [430, 420],
  [300, 640],
  [321, 441],
  [240, 427], // 360 × 640 con zoom al 150%: viewport CSS arrotondato.
] as const;

/** Dove sta "Inizia" a ogni misura di schermo. */
async function startBoxes(page: Page) {
  const boxes = [];
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    const box = await button(page, 'Inizia').boundingBox();
    expect(box, `"Inizia" a ${width}×${height}`).not.toBeNull();
    boxes.push({ width, height, box });
  }
  await page.setViewportSize({ width: 412, height: 839 });
  return boxes;
}

/** "Aggiorna" è almeno 48×48, sta nello schermo e non tocca gli altri pulsanti. */
async function expectClear(page: Page) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    const box = (await action(page).boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
    const problems = await action(page).evaluate((el) => {
      const mine = el.getBoundingClientRect();
      const out =
        mine.left < 0 || mine.top < 0 || mine.right > innerWidth || mine.bottom > innerHeight;
      const covered = [...document.querySelectorAll('.l-empty button')]
        .filter((other) => other !== el)
        .filter((other) => {
          const r = other.getBoundingClientRect();
          return (
            r.left < mine.right && r.right > mine.left && r.top < mine.bottom && r.bottom > mine.top
          );
        })
        .map((other) => other.getAttribute('aria-label') ?? other.textContent);
      const hit = document.elementFromPoint(mine.x + mine.width / 2, mine.y + mine.height / 2);
      return { out, covered, hit: hit === el };
    });
    expect(problems, `${width}×${height}`).toEqual({ out: false, covered: [], hit: true });

    const textBoxes = await notice(page).evaluate((row) => {
      const rects = (el: Element) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return [...range.getClientRects()];
      };
      const ask = row.closest('.home-ask')!;
      const otherTexts = [...ask.querySelectorAll('.home-say, .home-minutes')].flatMap((el) => {
        // Il rettangolo del font può essere più alto della riga, anche per il solo spazio bianco.
        const line = el.getBoundingClientRect();
        return rects(el).map((text) => ({
          left: text.left,
          right: text.right,
          top: Math.max(text.top, line.top),
          bottom: Math.min(text.bottom, line.bottom),
        }));
      });
      return [...row.querySelectorAll('span, button')].map((target) => {
        const lines = rects(target);
        return {
          text: target.textContent,
          lines: lines.length,
          offscreen: lines.some(
            (line) =>
              line.left < 0 || line.top < 0 || line.right > innerWidth || line.bottom > innerHeight,
          ),
          overlaps: lines.some((line) =>
            otherTexts.some(
              (r) =>
                r.left < line.right &&
                r.right > line.left &&
                r.top < line.bottom &&
                r.bottom > line.top,
            ),
          ),
        };
      });
    });
    expect(textBoxes.map(({ text }) => text)).toEqual(['Nuova versione', 'Aggiorna']);
    for (const { text, lines, offscreen, overlaps } of textBoxes) {
      expect(lines, `testo "${text}" a ${width}×${height}`).toBeGreaterThan(0);
      expect({ offscreen, overlaps }, `testo "${text}" a ${width}×${height}`).toEqual({
        offscreen: false,
        overlaps: false,
      });
    }
  }
  await page.setViewportSize({ width: 412, height: 839 });
}

async function startWorkout(page: Page) {
  await button(page, 'Tutti gli allenamenti').click();
  await page.locator('.all-row', { hasText: 'Corpo intero rapido' }).click();
  // Prima della partenza la riga non c'è.
  await expect(button(page, 'Inizia')).toBeVisible();
  await expect(action(page)).toHaveCount(0);
  await button(page, 'Inizia').click();
  await expect(running(page)).toBeVisible();
}

/** Ripetizioni, tempi e riposi avanzano da soli: basta far passare il tempo. */
async function finishWorkout(page: Page) {
  const done = page.getByRole('heading', { name: 'Allenamento completato' });
  await expect(async () => {
    await page.clock.fastForward(5_000);
    await expect(done).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 80_000, intervals: [0] });
  await button(page, 'Fine').click();
}

async function history(page: Page) {
  await button(page, 'Storico').click();
  const entry = page.getByRole('listitem');
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText('Corpo intero rapido');
  await page.goBack();
}

test('T-937: i testi della nuova versione lasciano liberi la cifra e i pulsanti', async ({
  page,
}) => {
  test.slow();
  const site = await serve();
  try {
    await open(page, site.url);
    const starts = await startBoxes(page);
    await button(page, 'Storico').click();
    site.publish();
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
    await expect.poll(() => waiting(page)).toBe('installed');
    await expect(action(page)).toHaveCount(0);

    await page.goBack();
    await expect(notice(page)).toHaveText('Nuova versioneAggiorna');
    // La riga non sposta "Inizia" (REQ-NFR-05).
    expect(await startBoxes(page)).toEqual(starts);
    await expectClear(page);
  } finally {
    site.close();
  }
});

test('T-933: la versione nuova si propone e il tocco la attiva, con i dati al loro posto', async ({
  page,
}) => {
  test.slow();
  const site = await serve();
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  try {
    await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
    await open(page, site.url);
    // Prima installazione: nessuna riga.
    await expect(action(page)).toHaveCount(0);
    await button(page, 'Livello: Principiante').click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Intermedio/ })
      .click();
    await expect(page.getByRole('dialog')).toBeHidden();
    // Per 500 ms dopo l'evento `close` del pannello, che arriva dopo, la Home ignora i tocchi.
    await page.waitForTimeout(600);
    await startWorkout(page);
    await finishWorkout(page);
    await history(page);
    const before = await cachedAssets(page);
    site.publish();

    // All'apertura si cerca: la versione nuova arriva e resta in attesa.
    await page.reload();
    await expect(action(page)).toBeVisible();
    await expect(notice(page)).toHaveText('Nuova versioneAggiorna');
    expect(await waiting(page)).toBe('installed');
    await expect(version(page)).not.toHaveAttribute('data-build', 'due');

    let loads = 0;
    page.on('load', () => loads++);
    await action(page).click();
    await expect(version(page)).toHaveAttribute('data-build', 'due');
    await expect(button(page, 'Storico')).toBeVisible();
    await expect(action(page)).toHaveCount(0);
    expect(await waiting(page)).toBeUndefined();
    // Un secondo ricaricamento arriverebbe entro pochi secondi.
    await page.waitForTimeout(3_000);
    expect(loads).toBe(1);

    await expect(button(page, 'Livello: Intermedio')).toBeVisible();
    await history(page);
    const after = await cachedAssets(page);
    expect(after).not.toEqual(before);
    expect((await readdir(join(second, 'assets'))).sort()).toEqual(after);
    expect(errors).toEqual([]);
  } finally {
    site.close();
  }
});

test('T-933: in primo piano cerca al massimo ogni 30 minuti; senza rete non succede niente', async ({
  page,
  context,
}) => {
  const site = await serve();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  // Conta le ricerche chieste dall'app: il browser fa anche le sue, dopo ogni apertura.
  await page.addInitScript(() => {
    const page = window as unknown as { searches: number };
    page.searches = 0;
    const real = ServiceWorkerRegistration.prototype.update;
    ServiceWorkerRegistration.prototype.update = function (this: ServiceWorkerRegistration) {
      page.searches++;
      return real.call(this);
    };
  });
  const searches = () => page.evaluate(() => (window as unknown as { searches: number }).searches);
  try {
    await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
    await open(page, site.url);
    await mark(page);
    await context.setOffline(true);
    await page.clock.fastForward('31:00');
    await foreground(page);
    await expect.poll(searches).toBe(2);
    await page.waitForTimeout(1_000);
    await expect(action(page)).toHaveCount(0);
    await marked(page);
    // Anche all'apertura senza rete.
    await page.reload();
    await expect(button(page, 'Storico')).toBeVisible();
    await expect.poll(searches).toBe(1);
    await page.waitForTimeout(1_000);
    await expect(action(page)).toHaveCount(0);
    expect(errors).toEqual([]);

    await context.setOffline(false);
    await page.reload();
    await expect.poll(searches).toBe(1);
    // Passa la ricerca che il browser fa da sé dopo l'apertura.
    await page.waitForTimeout(3_000);
    await mark(page);
    site.publish();
    await page.clock.fastForward('29:00');
    await foreground(page);
    await page.waitForTimeout(1_000);
    expect(await searches()).toBe(1);
    await expect(action(page)).toHaveCount(0);

    await page.clock.fastForward('02:00');
    await foreground(page);
    await expect(action(page)).toBeVisible();
    expect(await searches()).toBe(2);
    await marked(page);
  } finally {
    site.close();
  }
});

test('T-933: due finestre e la pagina di prova: l’allenamento non si interrompe', async ({
  page: first,
  context,
}) => {
  test.slow();
  const site = await serve();
  const errors: Error[] = [];
  context.on('weberror', (error) => errors.push(error.error()));
  try {
    await open(first, site.url);
    const trial = await context.newPage();
    await trial.goto(`${site.url}coach-lab/`);
    await expect(trial.getByRole('heading', { name: 'Coach, pagina di prova' })).toBeVisible();
    await mark(trial);

    const training = await context.newPage();
    await training.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
    await training.goto(site.url);
    await startWorkout(training);
    await mark(training);

    // La versione nuova arriva durante l'allenamento, anche in pausa: nessuna riga.
    site.publish();
    await first.reload();
    await expect(action(first)).toBeVisible();
    await expect.poll(() => waiting(training)).toBe('installed');
    await expect(action(training)).toHaveCount(0);
    await training.bringToFront();
    await training.clock.fastForward(5_000);
    await button(training, 'Pausa').click();
    await expect(training.locator('h1')).toHaveText('In pausa');
    await expect(action(training)).toHaveCount(0);
    await button(training, 'Riprendi').click();
    const controller = await training.evaluateHandle(() => navigator.serviceWorker.controller);

    await first.bringToFront();
    await action(first).click();
    await expect(version(first)).toHaveAttribute('data-build', 'due');

    // La versione nuova controlla anche le altre finestre, che però non si ricaricano.
    await expect
      .poll(() =>
        training.evaluate((old) => navigator.serviceWorker.controller !== old, controller),
      )
      .toBe(true);
    await marked(training);
    await marked(trial);
    await expect(version(training)).not.toHaveAttribute('data-build', 'due');

    await training.bringToFront();
    // L'allenamento va avanti anche senza rete: non servono file della versione vecchia.
    await context.setOffline(true);
    await finishWorkout(training);
    await context.setOffline(false);
    await marked(training);

    // Tornati nella Home, la riga c'è: il tocco carica la versione nuova.
    await expect(action(training)).toBeVisible();
    await history(training);
    await marked(training);
    await action(training).click();
    await expect(version(training)).toHaveAttribute('data-build', 'due');
    await expect(action(training)).toHaveCount(0);
    await history(training);
    await marked(trial);
    expect(errors).toEqual([]);
  } finally {
    site.close();
  }
});
