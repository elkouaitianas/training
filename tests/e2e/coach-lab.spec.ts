/// <reference lib="dom" />
// T-925: pagina di prova "Coach", con la camera finta di Chromium e il modello vero.
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const executablePath = process.env['PW_CHROMIUM_PATH'];
test.use({
  launchOptions: {
    ...(executablePath ? { executablePath } : {}),
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  },
  permissions: ['camera'],
});

const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

// La build della pagina va in una cartella temporanea: `dist/` è dell'app, e la build dell'app
// fatta da Playwright la svuota.
let lab: string;
let server: Server;
let site: string;
/** Vero: `sw.js` come prima di T-925, senza l'esclusione della pagina di prova. */
let oldWorker = false;

test.beforeAll(async () => {
  test.setTimeout(240_000);
  lab = await mkdtemp(join(tmpdir(), 'coach-lab-'));
  const args = ['node_modules/vite/bin/vite.js', 'build', '--outDir', lab, '--emptyOutDir'];
  // Vite ammette una sola build per progetto: gli altri processi di prova aspettano il turno.
  await expect(() =>
    execFileSync(process.execPath, [...args, '--config', 'tools/coach-lab/vite.config.ts'], {
      stdio: 'pipe',
    }),
  ).toPass({ timeout: 180_000, intervals: [1000, 2000] });
  server = createServer((request, response) => {
    const { pathname } = new URL(request.url!, 'http://localhost');
    const path = pathname.replace(/^\/training\//, '');
    const inLab = path.startsWith('coach-lab/');
    const name = inLab ? path.slice('coach-lab/'.length) : path;
    const file = join(inLab ? lab : 'dist', name || 'index.html');
    readFile(file).then(
      (body) => {
        response.writeHead(200, {
          'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
          'Cache-Control': 'no-cache',
        });
        response.end(
          oldWorker && file === join('dist', 'sw.js')
            ? body.toString().replace(/,\{denylist:\[[^\]]*\]\}/, '')
            : body,
        );
      },
      () => response.writeHead(404).end(),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
  site = `http://localhost:${(server.address() as AddressInfo).port}/training/`;
});

test.afterAll(async () => {
  server?.closeAllConnections();
  server?.close();
  await rm(lab, { recursive: true, force: true });
});

const open = (page: Page) => page.goto(`${site}coach-lab/`);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const title = (page: Page) => page.getByRole('heading', { name: 'Coach, pagina di prova' });

/** Ricorda i flussi della fotocamera e, a richiesta, fa fallire la prima domanda. */
const watchCamera = (page: Page, failure?: string) =>
  page.addInitScript((failure) => {
    const camera = window as unknown as { streams: MediaStream[]; asked: number };
    camera.streams = [];
    camera.asked = 0;
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      if (camera.asked++ === 0 && failure) throw new DOMException('prova', failure);
      const stream = await real(constraints);
      camera.streams.push(stream);
      return stream;
    };
  }, failure);
const cameraStates = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { streams: MediaStream[] }).streams.flatMap((s) =>
      s.getTracks().map((t) => t.readyState),
    ),
  );
/** Il modello è partito e ha analizzato un fotogramma senza persone. */
const analysed = (page: Page) =>
  expect(page.locator('.message')).toHaveText('Non ti vedo', { timeout: 60_000 });

/** Nessun pulsante e nessun testo esce dallo schermo in larghezza. */
async function expectFits(page: Page) {
  for (const viewport of [
    { width: 360, height: 780 },
    { width: 780, height: 360 },
  ]) {
    await page.setViewportSize(viewport);
    const problems = await page.evaluate(() => {
      const out = [...document.querySelectorAll('#app :is(h1, p, button, li, legend)')].filter(
        (el) => {
          const box = el.getBoundingClientRect();
          return box.width > 0 && (box.left < 0 || box.right > window.innerWidth);
        },
      );
      const small = [...document.querySelectorAll('button')].filter((el) => {
        const box = el.getBoundingClientRect();
        return box.height < 48 || box.width < 48;
      });
      const stage = document.querySelector('.stage');
      const cut = stage
        ? [...stage.querySelectorAll('button, p:not(:empty)')].filter((el) => {
            const box = el.getBoundingClientRect();
            return box.top < 0 || box.bottom > window.innerHeight;
          })
        : [];
      return [...out, ...small, ...cut].map((el) => el.textContent);
    });
    expect(problems).toEqual([]);
  }
}

test('T-925: la pagina si apre, non si indicizza e non accende la fotocamera da sola', async ({
  page,
}) => {
  await watchCamera(page);
  await open(page);
  await expect(title(page)).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute(
    'content',
    /connect-src 'self'/,
  );
  for (const name of ['Squat', 'Flessioni', 'Ponte glutei', 'Affondi', 'Plank']) {
    await expect(button(page, name)).toBeVisible();
  }
  await expect(page.getByText(/in verticale, fermo .*alla distanza che lo spazio/)).toBeVisible();
  await button(page, 'Di lato').click();
  await expect(page.getByText('Telefono in verticale, a 2–2,5 m.')).toBeVisible();
  await button(page, 'Flessioni').click();
  await expect(button(page, 'Flessioni')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Telefono in orizzontale, a 2–2,5 m.')).toBeVisible();
  await button(page, 'Plank').click();
  await expect(button(page, 'Taratura (5 ripetizioni)')).toHaveCount(0);
  await expectFits(page);
  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(0);
});

test('T-925: il modello vero parte, dice "Non ti vedo" e niente esce dal sito', async ({
  page,
  context,
}) => {
  test.slow();
  const urls: string[] = [];
  context.on('request', (request) => urls.push(request.url()));
  await watchCamera(page);
  await open(page);
  await button(page, 'Avvia fotocamera').click();
  await analysed(page);
  await expect(page.locator('.state')).toHaveText('Non ti vedo');
  await expect(page.locator('.view')).toHaveClass(/mirror/);
  await expectFits(page);
  expect(await cameraStates(page)).toEqual(['live']);

  // La CSP vale anche nel worker.
  const [worker] = page.workers();
  expect(
    await worker!.evaluate(async () => {
      const blocked = new Promise<string>((resolve) =>
        addEventListener('securitypolicyviolation', (e) => resolve(e.violatedDirective)),
      );
      await fetch('https://example.com/').catch(() => {});
      return blocked;
    }),
  ).toBe('connect-src');

  await button(page, 'Annulla').click();
  await expect(title(page)).toBeVisible();
  expect(await cameraStates(page)).toEqual(['ended']);

  // Si vedono anche le richieste del worker, e sono tutte del sito.
  expect(urls.some((url) => url.endsWith('.wasm'))).toBe(true);
  expect(urls.some((url) => url.endsWith('pose_landmarker_full.task'))).toBe(true);
  const outside = urls.filter(
    (url) => !url.startsWith(site) && !/^(blob|data):/.test(url) && !url.includes('example.com'),
  );
  expect(outside).toEqual([]);
});

test('T-925: in background la fotocamera si spegne; lite e GPU partono', async ({ page }) => {
  test.slow();
  await watchCamera(page);
  await open(page);
  await button(page, 'lite, meno preciso').click();
  await button(page, 'GPU').click();
  await button(page, 'Avvia fotocamera').click();
  // Con la GPU o con il ritorno alla CPU, l'analisi arriva.
  await analysed(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(title(page)).toBeVisible();
  expect(await cameraStates(page)).toEqual(['ended']);
});

for (const [failure, message] of [
  ['NotAllowedError', 'Non hai dato il permesso di usare la fotocamera. Consentilo e riprova.'],
  ['NotFoundError', 'Non trovo una fotocamera.'],
  ['NotReadableError', 'La fotocamera è occupata. Chiudi l’altra app e riprova.'],
] as const) {
  test(`T-925: ${failure}, messaggio chiaro e "Riprova"`, async ({ page }) => {
    test.slow();
    await watchCamera(page, failure);
    await open(page);
    await button(page, 'Avvia fotocamera').click();
    await expect(page.getByRole('alert')).toHaveText(message);
    await expectFits(page);
    await button(page, 'Riprova').click();
    await analysed(page);
  });
}

/** Un secondo di video grigio, creato dal browser: sulla CI non ci sono video di prova. */
async function greyVideo(page: Page): Promise<Buffer> {
  await page.goto(`${site}favicon-48.png`);
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [320, 240];
    const context = canvas.getContext('2d')!;
    const recorder = new MediaRecorder(canvas.captureStream(15), { mimeType: 'video/webm' });
    const parts: Blob[] = [];
    recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.start();
    const from = performance.now();
    await new Promise<void>((resolve) => {
      const paint = () => {
        context.fillStyle = `hsl(0 0% ${40 + Math.random() * 10}%)`;
        context.fillRect(0, 0, 320, 240);
        if (performance.now() - from < 1000) requestAnimationFrame(paint);
        else resolve();
      };
      paint();
    });
    await new Promise((resolve) => ((recorder.onstop = resolve), recorder.stop()));
    return [...new Uint8Array(await new Blob(parts).arrayBuffer())];
  });
  return Buffer.from(bytes);
}

test('T-925: un video, fine serie, risultati, copia e cancellazione', async ({ page, context }) => {
  test.slow();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const buffer = await greyVideo(page);
  await watchCamera(page);
  await open(page);
  await button(page, 'Di lato').click();
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'prova.webm', mimeType: 'video/webm', buffer });
  await expect(page.getByText('Quante ne hai fatte davvero?')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('Contate 0.')).toBeVisible();
  // Il numero vero parte vuoto: senza una scelta non si salva.
  const real = page.getByLabel('Numero vero');
  await expect(real).toHaveValue('');
  await expect(button(page, 'Salva')).toBeDisabled();
  await button(page, 'Più').click();
  await expect(real).toHaveValue('0');
  await button(page, 'Più').click();
  await button(page, 'Più').click();
  await button(page, 'Meno').click();
  await expect(page.locator('p[role="status"]')).toHaveText('Errore: -1');
  await expectFits(page);
  await button(page, 'Salva').click();
  // La serie da video è in elenco ma fuori dal totale.
  await expect(page.locator('.total')).toHaveCount(0);
  await expect(page.locator('ol li')).toContainText(
    'contate 0, vere 1. full GPU, video, fuori dal totale.',
  );
  await expectFits(page);

  await button(page, 'Copia risultati').click();
  await expect(page.locator('p[role="status"]')).toHaveText('Copiato.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('contate 0, vere 1.');

  // Restano dopo la ricarica; si cancellano solo con la conferma.
  await page.reload();
  await button(page, 'Risultati').click();
  page.once('dialog', (dialog) => void dialog.dismiss());
  await button(page, 'Cancella tutto').click();
  await expect(page.locator('ol li')).toHaveCount(1);
  page.once('dialog', (dialog) => void dialog.accept());
  await button(page, 'Cancella tutto').click();
  await expect(page.getByText('Nessuna serie salvata.')).toBeVisible();
  // Il video non accende la fotocamera.
  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(0);
});

test('T-925: l’app non cambia e non ha collegamenti alla prova', async ({ page }) => {
  const worker = await readFile('dist/sw.js', 'utf8');
  expect(worker).not.toMatch(/url:"[^"]*(coach|\.wasm|\.task)/);
  await page.goto(site);
  await expect(page.getByRole('button', { name: 'Storico' })).toBeVisible();
  expect(await page.locator('a[href*="coach"]').count()).toBe(0);
});

test('T-925: con il service worker dell’app attivo si apre la prova', async ({ page }) => {
  await page.goto(site);
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.reload();
  await open(page);
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await expect(title(page)).toBeVisible();
});

test('T-925: con un service worker vecchio la prova si apre dopo aver chiuso l’app', async ({
  page,
  context,
}) => {
  oldWorker = true;
  try {
    await page.goto(site);
    await page.evaluate(async () => void (await navigator.serviceWorker.ready));
    await page.reload();
    // La versione vecchia risponde con la Home.
    await open(page);
    await expect(page.getByRole('button', { name: 'Storico' })).toBeVisible();

    // Esce la versione nuova: resta in attesa finché l'app è aperta.
    oldWorker = false;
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
    await expect(async () => {
      const reopened = await context.newPage();
      try {
        await open(reopened);
        await expect(title(reopened)).toBeVisible({ timeout: 500 });
      } finally {
        await reopened.close();
      }
    }).toPass();
  } finally {
    oldWorker = false;
  }
});

/**
 * T-926. Al posto del rilevamento, un worker finto: una persona di fronte al telefono, in
 * appoggio. `low` la abbassa, `delegate` cambia il calcolo come farebbe il ripiego.
 */
const fakePose = (page: Page) =>
  page.addInitScript(() => {
    const fake = {
      low: false,
      standing: false,
      lying: false,
      gone: false,
      /** Un fotogramma ogni quattro con le ginocchia coperte: l'inquadratura non regge. */
      flicker: false,
      /** Ponte visto dalla testa: il corpo è corto rispetto al ginocchio. */
      frontal: false,
      /** Spostamento di lato, in larghezze d'immagine. */
      dx: 0,
      frames: 0,
      delegate: 'GPU',
      said: [] as string[],
    };
    Object.assign(window, { fake });
    const speak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = (u) => (fake.said.push(u.text), speak(u));
    /** In piedi davanti al telefono; `low` = in fondo allo squat, con le cosce quasi parallele. */
    const standing = () => {
      const [shoulder, hip, knee] = fake.low ? [0.55, 0.75, 0.76] : [0.35, 0.55, 0.72];
      const rows = [shoulder, (shoulder + hip) / 2, hip, hip, knee, 0.9];
      const all = Array.from({ length: 33 }, () => ({ x: 0.5, y: shoulder - 0.08, v: 0.9 }));
      [11, 13, 15, 23, 25, 27].forEach((joint, row) =>
        [-1, 1].forEach((side, i) => {
          all[joint + i] = { x: 0.5 + side * 0.04, y: rows[row]!, v: 0.9 };
        }),
      );
      return all;
    };
    /** Sdraiato sulla schiena, di lato, con le ginocchia piegate. */
    const lying = () => {
      const all = Array.from({ length: 33 }, () => ({ x: 0.15, y: 0.8, v: 0.9 }));
      const rows: [number, number, number][] = [
        [11, 0.25, 0.8],
        [13, 0.33, 0.8],
        [15, 0.42, 0.8],
        [23, 0.5, 0.8],
        [25, 0.65, 0.68],
        [27, 0.75, 0.8],
      ];
      for (const [i, x, y] of rows) all[i] = all[i + 1] = { x, y, v: 0.9 };
      // Una figura costruita con `sim.ts`, a 36° dalla testa: inquadratura buona, vista no.
      if (fake.frontal) {
        const head: [number, number, number, number][] = [
          [0, 0.346, 0.649, 0.9],
          [11, 0.405, 0.649, 0.4],
          [12, 0.319, 0.647, 0.9],
          [13, 0.443, 0.613, 0.4],
          [14, 0.333, 0.601, 0.9],
          [15, 0.472, 0.67, 0.4],
          [16, 0.357, 0.674, 0.9],
          [23, 0.439, 0.645, 0.9],
          [24, 0.39, 0.639, 0.9],
          [25, 0.489, 0.474, 0.4],
          [26, 0.421, 0.458, 0.9],
          [27, 0.542, 0.659, 0.4],
          [28, 0.452, 0.663, 0.9],
        ];
        all.fill({ x: 0.5, y: 0.5, v: 0 });
        for (const [i, x, y, v] of head) all[i] = { x, y, v };
      }
      return all;
    };
    const points = () => {
      if (fake.gone) return null;
      if (fake.lying) return lying();
      if (fake.standing) {
        const covered = fake.flicker && fake.frames % 4 === 0;
        return standing().map((p, i) => ({
          ...p,
          x: p.x + fake.dx,
          v: covered && (i === 25 || i === 26) ? 0.1 : p.v,
        }));
      }
      const shoulder = fake.low ? 0.65 : 0.35;
      const all = Array.from({ length: 33 }, () => ({ x: 0.5, y: shoulder, v: 0.9 }));
      [-1, 1].forEach((side, i) => {
        const x = 0.5 + side * 0.08;
        all[11 + i] = { x, y: shoulder, v: 0.9 };
        // Braccia quasi tese, come chi è pronto a fare una flessione.
        all[13 + i] = { x: x + side * 0.02, y: (shoulder + 0.8) / 2, v: 0.9 };
        all[15 + i] = { x, y: 0.8, v: 0.9 };
        all[23 + i] = { x: 0.5 + side * 0.05, y: shoulder + 0.18, v: 0.9 };
        // Di fronte le gambe non si vedono.
        all[25 + i]!.v = all[27 + i]!.v = 0.1;
      });
      return all;
    };
    window.Worker = class {
      onmessage: ((event: { data: unknown }) => void) | null = null;
      onerror: null = null;
      postMessage(message: { type: string; bitmap?: ImageBitmap }) {
        message.bitmap?.close();
        if (message.type === 'frame') fake.frames++;
        const data =
          message.type === 'init'
            ? { type: 'ready', delegate: fake.delegate }
            : { type: 'pose', delegate: fake.delegate, points: points() };
        // 40 ms, non 30: a ridosso di due disegni (33 ms) pochi ms cambiano le analisi al secondo.
        if (message.type !== 'restart') setTimeout(() => this.onmessage?.({ data }), 40);
      }
      terminate() {
        this.onmessage = null;
      }
    } as unknown as typeof Worker;
  });
interface Fake {
  low: boolean;
  standing: boolean;
  lying: boolean;
  gone: boolean;
  flicker: boolean;
  frontal: boolean;
  dx: number;
  frames: number;
  delegate: string;
  said: string[];
}
const fake = (page: Page, change: Partial<Fake>) =>
  page.evaluate(
    (change) => void Object.assign((window as unknown as { fake: Fake }).fake, change),
    change,
  );
const said = (page: Page) => page.evaluate(() => (window as unknown as { fake: Fake }).fake.said);

test('T-926: "Di fronte" solo per le flessioni; GPU iniziale e scelta ricordata', async ({
  page,
}) => {
  await open(page);
  await expect(button(page, 'GPU')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'Di fronte')).toHaveCount(0);
  await button(page, 'Flessioni').click();
  await button(page, 'Di fronte').click();
  await expect(page.getByText('per terra e quasi dritto, a 2–2,5 m.')).toBeVisible();
  await expect(page.getByText('Soglie iniziali.')).toBeVisible();
  await expectFits(page);
  // Per gli altri esercizi "Di fronte" non c'è: torna la vista automatica.
  await button(page, 'Squat').click();
  await expect(button(page, 'Automatica')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'CPU').click();
  await page.reload();
  await expect(button(page, 'CPU')).toHaveAttribute('aria-pressed', 'true');
});

test('T-926: avviso sulla posizione, che non blocca la partenza', async ({ page }) => {
  test.slow();
  await fakePose(page);
  await open(page);
  await button(page, 'Flessioni').click();
  await button(page, 'Di lato').click();
  await button(page, 'Avvia fotocamera').click();
  const warning = page.getByRole('alert');
  await expect(warning).toHaveText('Sei di fronte, hai scelto Di lato.');
  await expectFits(page);
  // In orizzontale il numero del conto alla rovescia non tocca il messaggio.
  await page.setViewportSize({ width: 780, height: 360 });
  await expect(page.locator('.message')).toHaveText('Mettiti in posizione.');
  await expect(page.locator('.big')).not.toBeEmpty();
  const number = (await page.locator('.big').boundingBox())!;
  const message = (await page.locator('.message').boundingBox())!;
  expect(number.y + number.height).toBeLessThanOrEqual(message.y);
  // La serie parte lo stesso; a serie iniziata l'avviso sparisce.
  await expect(button(page, 'Termina')).toBeVisible({ timeout: 15_000 });
  await expect(warning).toBeEmpty();
  expect(await said(page)).toContain('Sei di fronte, hai scelto Di lato.');
});

test('T-926: di fronte conta, ripiega sulla CPU e spiega i fotogrammi', async ({
  page,
  context,
}) => {
  test.slow();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await fakePose(page);
  await open(page);
  await button(page, 'Flessioni').click();
  await button(page, 'Di fronte').click();
  await button(page, 'Avvia fotocamera').click();
  await expect(button(page, 'Termina')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('alert')).toBeEmpty();
  const big = page.locator('.big');
  const rep = async (count: string) => {
    await page.waitForTimeout(400);
    await fake(page, { low: true });
    await page.waitForTimeout(700);
    await fake(page, { low: false });
    await expect(big).toHaveText(count);
  };
  await rep('1');
  await fake(page, { delegate: 'CPU' });
  await expect(page.locator('.notice')).toHaveText('La GPU non funziona: uso la CPU.');
  await expectFits(page);
  await rep('2');
  expect(await said(page)).toContain('La GPU non funziona: uso la CPU.');

  await button(page, 'Termina').click();
  await expect(page.getByRole('heading', { name: 'Flessioni, di fronte' })).toBeVisible();
  await button(page, 'Più').click();
  await button(page, 'Salva').click();
  await expect(page.locator('.total')).toContainText('Flessioni, di fronte: 1 serie');
  await expectFits(page);
  await button(page, 'Copia risultati').click();
  await expect(page.locator('p[role="status"]')).toHaveText('Copiato.');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('full CPU, camera.');
  expect(text).toMatch(/Fotogrammi: usati 100%, nessuna persona 0%;/);
  expect(text).toContain('segnale 0,53 – 1,58; soglie 0,90 e 1,05.');
  // La scelta resta GPU: il ripiego non la cambia.
  await button(page, 'Indietro').click();
  await expect(button(page, 'GPU')).toHaveAttribute('aria-pressed', 'true');
});

test('T-926: contesto WebGL perso a metà serie, si passa alla CPU', async ({ page }) => {
  test.slow();
  await watchCamera(page);
  await open(page);
  await button(page, 'Avvia fotocamera').click();
  await analysed(page);
  const notice = page.locator('.notice');
  // Senza una GPU che parte non c'è niente da perdere.
  test.skip((await notice.textContent()) !== '', 'La GPU non parte in questo browser');
  // Al prossimo controllo del contesto, lo si perde davvero.
  await page.workers()[0]!.evaluate(() => {
    const context = WebGL2RenderingContext.prototype;
    const real = context.isContextLost;
    context.isContextLost = function (this: WebGL2RenderingContext) {
      context.isContextLost = real;
      this.getExtension('WEBGL_lose_context')?.loseContext();
      return real.call(this);
    };
  });
  await expect(notice).toHaveText('La GPU non funziona: uso la CPU.', { timeout: 60_000 });
  await expect(page.locator('.message')).toHaveText('Non ti vedo');
});

/** T-927. Una ripetizione con la persona finta: giù e su. */
async function fakeRep(page: Page) {
  await page.waitForTimeout(900);
  await fake(page, { low: true });
  await page.waitForTimeout(900);
  await fake(page, { low: false });
}

test('T-927: "Automatica" è la scelta iniziale, con una sola indicazione', async ({ page }) => {
  await open(page);
  const hint = page.getByText('Non spostarlo tra un esercizio e l’altro.');
  for (const name of ['Squat', 'Affondi', 'Flessioni', 'Ponte glutei']) {
    await button(page, name).click();
    await expect(button(page, 'Automatica')).toHaveAttribute('aria-pressed', 'true');
    await expect(hint).toBeVisible();
    await expect(button(page, 'Taratura (5 ripetizioni)')).toHaveCount(0);
    await expect(button(page, 'Ripetizioni')).toHaveAttribute('aria-pressed', 'true');
  }
  await expectFits(page);
  await button(page, 'Plank').click();
  await expect(button(page, 'Automatica')).toHaveCount(0);
  await expect(button(page, 'Movimenti liberi')).toHaveCount(0);
  await expect(button(page, 'Di lato')).toHaveAttribute('aria-pressed', 'true');
});

test('T-927: squat in automatica, i due conteggi fino ai risultati', async ({ page, context }) => {
  test.slow();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await fakePose(page);
  await open(page);
  await fake(page, { standing: true });
  await button(page, 'Avvia fotocamera').click();
  await expect(button(page, 'Termina')).toBeVisible({ timeout: 15_000 });
  await fakeRep(page);
  await expect(page.locator('.big')).toHaveText('1');
  await fakeRep(page);
  await expect(page.locator('.big')).toHaveText('2');
  await expectFits(page);
  await button(page, 'Termina').click();
  // Persona di fronte: il metodo "Di lato" non vede il ginocchio piegarsi.
  await expect(page.getByText('Contate 2 (metodo di prima 0).')).toBeVisible();
  // I punti si scaricano solo con il tocco.
  const downloads: unknown[] = [];
  page.on('download', (d) => downloads.push(d));
  await expect(page.getByText('Solo le posizioni del corpo, nessuna immagine.')).toBeVisible();
  await button(page, 'Più').click();
  await expectFits(page);
  expect(downloads).toHaveLength(0);
  const download = page.waitForEvent('download');
  await button(page, 'Salva i punti della serie').click();
  const saved = await download;
  expect(saved.suggestedFilename()).toBe('coach-punti-squat.json');
  const points = JSON.parse(await readFile(await saved.path(), 'utf8')) as {
    frames: [number, number[] | null, number][];
  };
  expect(points).toMatchObject({
    version: 1,
    exercise: 'squat',
    view: 'auto',
    counted: 2,
    real: 2,
    thresholds: { lo: 72, hi: 90 },
  });
  expect(Object.keys(points).sort()).toEqual(
    'before counted delegate exercise frames model real seen size thresholds version view'.split(
      ' ',
    ),
  );
  expect(points.frames.filter((f) => f[2]).length).toBe(2);
  expect(points.frames[0]![0]).toBeLessThan(0);
  await expect(page.getByRole('heading')).toContainText('Squat, automatica (riconosciuta:');
  await button(page, 'Salva').click();
  await expect(page.locator('.total')).toContainText('Squat, automatica: 1 serie');
  await expectFits(page);
  await button(page, 'Copia risultati').click();
  await expect(page.locator('p[role="status"]')).toHaveText('Copiato.');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('contate 2 (metodo di prima 0), vere 2.');
  expect(text).toContain('soglie 0,72 e 0,90.');
});

test('T-927: chi si sposta durante il conto sente di fermarsi, mai uno 0 muto', async ({
  page,
}) => {
  test.slow();
  await fakePose(page);
  await open(page);
  await fake(page, { standing: true });
  // Il conto alla rovescia resta nei movimenti liberi (T-929).
  await button(page, 'Movimenti liberi').click();
  await button(page, 'Avvia fotocamera').click();
  await expect(page.locator('.big')).toHaveText('4', { timeout: 15_000 });
  await fake(page, { low: true });
  await expect(page.locator('.message')).toHaveText('Resta fermo in piedi.', { timeout: 10_000 });
  await expect(button(page, 'Termina')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText('Fermati in piedi un momento: così conto.')).toBeVisible({
    timeout: 15_000,
  });
  expect(await page.evaluate(() => (window as unknown as { fake: Fake }).fake.said)).toContain(
    'Resta fermo in piedi.',
  );
});

test('T-927: affondi, il passo si chiede durante il conto, dopo i piedi uniti', async ({
  page,
}) => {
  test.slow();
  await fakePose(page);
  await open(page);
  await button(page, 'Affondi').click();
  await expect(page.getByText('Prima stai a piedi uniti, fermo.')).toBeVisible();
  await expectFits(page);
  await fake(page, { standing: true });
  await button(page, 'Movimenti liberi').click();
  await button(page, 'Avvia fotocamera').click();
  await expect(page.locator('.message')).toHaveText(
    'Sul posto: fai il passo adesso. Alternati: resta a piedi uniti.',
    { timeout: 15_000 },
  );
  await expect(button(page, 'Termina')).toBeVisible({ timeout: 10_000 });
  expect(await said(page)).toContain('Sul posto, fai il passo.');
});

test('T-927: "Movimenti liberi" finisce da sola dopo 60 s e non chiede il numero', async ({
  page,
}) => {
  test.slow();
  await page.clock.install();
  await fakePose(page);
  await open(page);
  await fake(page, { standing: true });
  await button(page, 'Movimenti liberi').click();
  await button(page, 'Avvia fotocamera').click();
  await expect(button(page, 'Termina')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.message')).toContainText('finisce da sola dopo 60 s.');
  await page.clock.fastForward(61_000);
  await expect(page.getByText('Conteggi falsi: 0 (metodo di prima 0).')).toBeVisible();
  await expect(page.getByLabel('Numero vero')).toHaveCount(0);
  expect(await said(page)).toContain('Fine. Prova finita.');
  await expectFits(page);
  await button(page, 'Salva').click();
  await expect(page.locator('.total')).toHaveText(
    'Movimenti liberi, Squat, automatica: 1 prova, conteggi falsi 0 (metodo di prima 0).',
  );
});

test('T-927: flessioni in automatica, la vista si riconosce prima del via', async ({ page }) => {
  test.slow();
  await fakePose(page);
  await open(page);
  await button(page, 'Flessioni').click();
  await button(page, 'Avvia fotocamera').click();
  await expect(button(page, 'Termina')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.notice')).toHaveText('Vista riconosciuta: di fronte.');
  await expect(page.getByRole('alert')).toBeEmpty();
  await expectFits(page);
  await fakeRep(page);
  await expect(page.locator('.big')).toHaveText('1');
  await button(page, 'Termina').click();
  await expect(page.getByText('Contate 1 (metodo di prima 0).')).toBeVisible();
  await expect(page.getByRole('heading')).toHaveText(
    'Flessioni, automatica (riconosciuta: di fronte)',
  );
  expect(await said(page)).toContain('Via. Vista riconosciuta: di fronte.');
});

const figure = (page: Page) => page.locator('svg.figure');
const mirror = (page: Page) => page.locator('.view');

test('T-929: si parte quando si è pronti, con la sagoma al posto del video', async ({ page }) => {
  test.slow();
  await fakePose(page);
  await open(page);
  // Accovacciato: lo schermo dice che cosa manca e non si parte.
  await fake(page, { standing: true, low: true });
  await button(page, 'Avvia fotocamera').click();
  const message = page.locator('.message');
  await expect(message).toHaveText('Stai in piedi, con le gambe distese.', { timeout: 15_000 });
  await expect(figure(page)).toHaveCount(0);
  await expect(mirror(page)).toBeVisible();
  const rate = async () => {
    const frames = () => page.evaluate(() => (window as unknown as { fake: Fake }).fake.frames);
    const from = await frames();
    await page.waitForTimeout(2000);
    return ((await frames()) - from) / 2;
  };
  const before = await rate();

  await fake(page, { low: false });
  // Un secondo da fermi e si parte: niente conto alla rovescia.
  await expect(button(page, 'Termina')).toBeVisible({ timeout: 2500 });
  await expect(message).toHaveText('Via!');
  expect(await said(page)).toContain('Via');
  expect(await said(page)).not.toContain('3');
  await expect(mirror(page)).toBeHidden();
  await expect(figure(page)).toBeVisible();
  const box = (await figure(page).boundingBox())!;
  // Il bordo è compreso.
  expect([Math.round(box.width), Math.round(box.height)]).toEqual([82, 146]);
  await expect(figure(page).locator('path')).toHaveCount(10);
  // La sagoma non toglie analisi.
  const during = await rate();
  test.info().annotations.push({ type: 'analisi/s', description: `${before} -> ${during}` });
  expect(during).toBeGreaterThan(0.8 * before);
  await fakeRep(page);
  await expect(page.locator('.big')).toHaveText('1');
  await expectFits(page);

  // Fuori di lato e poi senza nessuno: torna lo specchio, il conteggio resta.
  for (const [out, back] of [
    [{ dx: 0.48 }, { dx: 0 }],
    [{ gone: true }, { gone: false }],
  ]) {
    await fake(page, out!);
    await expect(message).toHaveText('Torna nell’inquadratura');
    await expect(mirror(page)).toBeVisible();
    await expect(figure(page)).toBeHidden();
    await expectFits(page);
    await fake(page, back!);
    await expect(figure(page)).toBeVisible();
    await expect(mirror(page)).toBeHidden();
    await expect(message).toHaveText('Via!');
    await expect(page.locator('.big')).toHaveText('1');
  }

  await button(page, 'Termina').click();
  await expect(figure(page)).toHaveCount(0);
  await expect(page.getByText(/^Via dopo \d+ s\.$/)).toBeVisible();
});

test('T-929: oltre 40 s lo dice una volta, aspetta ancora e lo scrive nei risultati', async ({
  page,
  context,
}) => {
  test.slow();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.clock.install();
  await fakePose(page);
  await open(page);
  await button(page, 'Ponte glutei').click();
  await fake(page, { standing: true });
  await button(page, 'Avvia fotocamera').click();
  await expect(page.locator('.state')).toHaveText('Ti vedo', { timeout: 15_000 });
  const text = 'Dopo 40 s l’app passerebbe a tempo. Qui aspetto ancora.';
  await expect(page.locator('.notice')).toBeEmpty();
  await page.clock.fastForward(41_000);
  await expect(page.locator('.notice')).toHaveText(text);
  await page.clock.fastForward(30_000);
  await expect(button(page, 'Annulla')).toBeVisible();
  expect((await said(page)).filter((s) => s === text)).toHaveLength(1);
  await expectFits(page);

  // A terra: riquadro largo.
  await fake(page, { lying: true });
  await expect(button(page, 'Termina')).toBeVisible({ timeout: 10_000 });
  // L'avviso dell'attesa sparisce al via.
  await expect(page.locator('.notice')).toBeEmpty();
  const box = (await figure(page).boundingBox())!;
  expect([Math.round(box.width), Math.round(box.height)]).toEqual([146, 112]);
  await button(page, 'Termina').click();
  const waited = await page.getByText(/^Via dopo \d+ s\.$/).textContent();
  expect(Number(waited!.match(/\d+/)![0])).toBeGreaterThanOrEqual(71);
  await button(page, 'Più').click();
  await button(page, 'Salva').click();
  await button(page, 'Copia risultati').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(waited!);
});

test('T-929: affondi, al via si chiede il passo sul posto', async ({ page }) => {
  await fakePose(page);
  await open(page);
  await button(page, 'Affondi').click();
  await fake(page, { standing: true });
  await button(page, 'Avvia fotocamera').click();
  await expect(page.locator('.message')).toHaveText('Via! Sul posto: fai il passo adesso.', {
    timeout: 15_000,
  });
  expect(await said(page)).toContain('Via');
});

test('T-929: il via vuole l’inquadratura buona per tutto il secondo', async ({ page }) => {
  await fakePose(page);
  await open(page);
  await fake(page, { standing: true, flicker: true });
  await button(page, 'Avvia fotocamera').click();
  await expect(page.locator('.state')).toHaveText('Ti vedo', { timeout: 15_000 });
  await page.waitForTimeout(3000);
  await expect(button(page, 'Annulla')).toBeVisible();
  await fake(page, { flicker: false });
  await expect(button(page, 'Termina')).toBeVisible({ timeout: 10_000 });
});

test('T-929: il ponte visto dalla testa non parte e chiede di mettersi di fianco', async ({
  page,
}) => {
  await fakePose(page);
  await open(page);
  await button(page, 'Ponte glutei').click();
  await fake(page, { lying: true, frontal: true });
  await button(page, 'Avvia fotocamera').click();
  const side = 'Mettiti di fianco al telefono.';
  await expect(page.locator('.warning')).toHaveText(side, { timeout: 15_000 });
  await page.waitForTimeout(2500);
  await expect(button(page, 'Annulla')).toBeVisible();
  // La frase si legge una volta sola.
  await expect(page.getByText(side)).toHaveCount(1);
  await fake(page, { frontal: false });
  await expect(button(page, 'Termina')).toBeVisible({ timeout: 10_000 });
});

test('T-929: fuori da più di 1,5 s si dice anche a voce, una volta per uscita', async ({
  page,
}) => {
  await fakePose(page);
  await open(page);
  await fake(page, { standing: true });
  await button(page, 'Avvia fotocamera').click();
  await expect(button(page, 'Termina')).toBeVisible({ timeout: 15_000 });
  const back = 'Torna nell’inquadratura';
  const times = async () => (await said(page)).filter((s) => s === back).length;
  // Un'uscita breve: si scrive, non si dice.
  await fake(page, { gone: true });
  await expect(page.locator('.message')).toHaveText(back);
  await fake(page, { gone: false });
  await expect(figure(page)).toBeVisible();
  expect(await times()).toBe(0);
  for (const exits of [1, 2]) {
    await fake(page, { gone: true });
    await expect.poll(times).toBe(exits);
    await page.waitForTimeout(1000);
    expect(await times()).toBe(exits);
    await fake(page, { gone: false });
    await expect(figure(page)).toBeVisible();
  }
});

test('T-929: in orizzontale numero, stato e sagoma non si coprono', async ({ page }) => {
  await fakePose(page);
  await open(page);
  await fake(page, { standing: true });
  await button(page, 'Avvia fotocamera').click();
  await expect(figure(page)).toBeVisible({ timeout: 15_000 });
  for (const size of [
    { width: 640, height: 360 },
    { width: 800, height: 360 },
    { width: 915, height: 412 },
  ]) {
    await page.setViewportSize(size);
    const boxes = [];
    for (const part of ['.state', '.big', 'svg.figure', '.message', '.stage button']) {
      // Il riquadro del numero può stringersi sotto le cifre: si misurano quelle.
      boxes.push({
        part,
        ...(await page.locator(part).evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          const own = element.getBoundingClientRect();
          const text = element.matches('.big') ? range.getBoundingClientRect() : own;
          const height = parseFloat(getComputedStyle(element).fontSize);
          const middle = (text.top + text.bottom) / 2;
          return element.matches('.big')
            ? { x: text.x, y: middle - height / 2, width: text.width, height }
            : { x: own.x, y: own.y, width: own.width, height: own.height };
        })),
      });
    }
    for (const [i, a] of boxes.entries()) {
      expect(a.y, a.part).toBeGreaterThanOrEqual(0);
      expect(a.y + a.height, a.part).toBeLessThanOrEqual(size.height);
      for (const b of boxes.slice(i + 1)) {
        const apart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y + 0.5 ||
          b.y + b.height <= a.y + 0.5;
        expect(apart, `${size.width}: ${a.part} e ${b.part}`).toBe(true);
      }
    }
  }
});
