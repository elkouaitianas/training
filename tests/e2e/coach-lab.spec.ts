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
    const fake = { low: false, delegate: 'GPU', said: [] as string[] };
    Object.assign(window, { fake });
    const speak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = (u) => (fake.said.push(u.text), speak(u));
    const points = () => {
      const shoulder = fake.low ? 0.65 : 0.35;
      const all = Array.from({ length: 33 }, () => ({ x: 0.5, y: shoulder, v: 0.9 }));
      [-1, 1].forEach((side, i) => {
        const x = 0.5 + side * 0.08;
        all[11 + i] = { x, y: shoulder, v: 0.9 };
        all[13 + i] = { x: x + side * 0.05, y: (shoulder + 0.8) / 2, v: 0.9 };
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
        const data =
          message.type === 'init'
            ? { type: 'ready', delegate: fake.delegate }
            : { type: 'pose', delegate: fake.delegate, points: points() };
        if (message.type !== 'restart') setTimeout(() => this.onmessage?.({ data }), 30);
      }
      terminate() {
        this.onmessage = null;
      }
    } as unknown as typeof Worker;
  });
interface Fake {
  low: boolean;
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
  // Cambiando esercizio la vista torna di lato.
  await button(page, 'Squat').click();
  await expect(button(page, 'Di lato')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'CPU').click();
  await page.reload();
  await expect(button(page, 'CPU')).toHaveAttribute('aria-pressed', 'true');
});

test('T-926: avviso sulla posizione, che non blocca la partenza', async ({ page }) => {
  test.slow();
  await fakePose(page);
  await open(page);
  await button(page, 'Flessioni').click();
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
