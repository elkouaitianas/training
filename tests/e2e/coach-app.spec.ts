/// <reference lib="dom" />
// T-935: il Coach nell'app, con la fotocamera finta di Chromium e il rilevamento finto. I file del
// Coach si scaricano davvero dalla build.
import { expect, test, type Page } from '@playwright/test';
import { checkScreen } from './screen';

const executablePath = process.env['PW_CHROMIUM_PATH'];
test.use({
  launchOptions: {
    ...(executablePath ? { executablePath } : {}),
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  },
  permissions: ['camera'],
});

type Body = 'standing' | 'low' | 'plank' | 'dip';
interface Fake {
  body: Body;
  gone: boolean;
  /** Spostamento di lato nell'immagine. */
  dx: number;
  frames: number;
  /** Il rilevamento smette di rispondere, o dà errore. */
  mute: boolean;
  broken: boolean;
  said: string[];
  asked: number;
  denied: boolean;
  streams: MediaStream[];
}
type Win = Window & { fake: Fake };

/** Voce, fotocamera (contata) e worker finti: una persona che si può muovere. */
const install = (page: Page) =>
  page.addInitScript(() => {
    const fake: Fake = {
      body: 'standing',
      gone: false,
      dx: 0,
      frames: 0,
      mute: false,
      broken: false,
      said: [],
      asked: 0,
      denied: false,
      streams: [],
    };
    Object.assign(window, { fake });
    const speak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = (u) => (fake.said.push(u.text), speak(u));
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      fake.asked++;
      if (fake.denied) throw new DOMException('prova', 'NotAllowedError');
      // Come un telefono tenuto in verticale.
      const stream = await real({ ...constraints, video: { width: 360, height: 640 } });
      fake.streams.push(stream);
      return stream;
    };

    /** In piedi davanti al telefono; `low` = in fondo allo squat. */
    const upright = (low: boolean) => {
      const [shoulder, hip, knee] = low ? [0.55, 0.75, 0.76] : [0.35, 0.55, 0.72];
      const rows = [shoulder, (shoulder + hip) / 2, hip, hip, knee, 0.9];
      const all = Array.from({ length: 33 }, () => ({ x: 0.5, y: shoulder - 0.08, v: 0.9 }));
      [11, 13, 15, 23, 25, 27].forEach((joint, row) =>
        [-1, 1].forEach((side, i) => {
          all[joint + i] = { x: 0.5 + side * 0.04, y: rows[row]!, v: 0.9 };
        }),
      );
      return all;
    };
    /** In appoggio, di fronte. */
    const pushup = (low: boolean) => {
      const shoulder = low ? 0.65 : 0.35;
      const all = Array.from({ length: 33 }, () => ({ x: 0.5, y: shoulder, v: 0.9 }));
      [-1, 1].forEach((side, i) => {
        // Spalle larghe circa metà dell'altezza sulle mani, in un'immagine verticale.
        const x = 0.5 + side * 0.19;
        all[11 + i] = { x, y: shoulder, v: 0.9 };
        all[13 + i] = { x: x + side * 0.045, y: (shoulder + 0.8) / 2, v: 0.9 };
        all[15 + i] = { x, y: 0.8, v: 0.9 };
        all[23 + i] = { x: 0.5 + side * 0.12, y: shoulder + 0.18, v: 0.9 };
        all[25 + i]!.v = all[27 + i]!.v = 0.1;
      });
      return all;
    };
    const points = () => {
      if (fake.gone) return null;
      const body = fake.body;
      const all =
        body === 'standing' || body === 'low' ? upright(body === 'low') : pushup(body === 'dip');
      return all.map((p) => ({ ...p, x: p.x + fake.dx }));
    };
    window.Worker = class {
      onmessage: ((event: { data: unknown }) => void) | null = null;
      onerror: (() => void) | null = null;
      postMessage(message: { type: string; bitmap?: ImageBitmap }) {
        message.bitmap?.close();
        if (message.type === 'restart') return;
        if (message.type === 'frame') fake.frames++;
        setTimeout(() => {
          if (fake.broken) return this.onerror?.();
          if (fake.mute && message.type === 'frame') return;
          const data =
            message.type === 'init'
              ? { type: 'ready', delegate: 'CPU' }
              : { type: 'pose', delegate: 'CPU', points: points() };
          this.onmessage?.({ data });
        }, 50);
      }
      terminate() {
        this.onmessage = null;
      }
    } as unknown as typeof Worker;
  });

const fake = (page: Page, change: Partial<Fake>) =>
  page.evaluate((change) => void Object.assign((window as unknown as Win).fake, change), change);
const read = <K extends keyof Fake>(page: Page, key: K) =>
  page.evaluate((key) => (window as unknown as Win).fake[key as 'said'], key) as Promise<Fake[K]>;
const said = (page: Page) => read(page, 'said');
const camera = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as Win).fake.streams.flatMap((s) => s.getTracks().map((t) => t.readyState)),
  );

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });
/** "Riprendi" durante un esercizio: prima il conto di 3 s (D-101). */
async function resume(page: Page) {
  await button(page, 'Riprendi').click();
  await expect(page.locator('.run-resume')).toBeVisible();
  await expect(page.locator('.run-resume')).toHaveCount(0);
}
const coachSwitch = (page: Page) => page.getByRole('switch', { name: 'Coach' });
const message = (page: Page) => page.getByTestId('coach-message');
const sub = (page: Page) => page.locator('.level > .l-empty .run-sub');
const count = (page: Page) => page.locator('main .run-count').first();
const name = (page: Page) => page.locator('.level > .l-empty .run-name');

const SHOTS = process.env['COACH_SHOTS'];
const shot = async (page: Page, label: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-${label}.png` });
};

async function pickLevel(page: Page, level: string) {
  await button(page, /^Livello:/).click();
  await page.getByRole('dialog').getByRole('button', { name: level }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  // Per 500 ms i tocchi sulla pagina non valgono.
  await page.waitForTimeout(550);
}

/** Home a livello intermedio, poi i dettagli dell'allenamento. */
async function details(page: Page, workout = 'Gambe e glutei') {
  await pickLevel(page, 'Intermedio');
  await button(page, 'Tutti gli allenamenti').click();
  await page.locator('.all-row', { hasText: workout }).click();
  await expect(page.getByRole('heading', { name: workout })).toBeVisible();
}

/** Un giro solo, e poche volte negli esercizi indicati. */
async function shorten(page: Page, amounts: Record<string, number> = {}) {
  await page.locator('.pre-rounds').click();
  const press = async (label: string) => {
    const less = button(page, `${label}: meno`);
    while ((await less.getAttribute('aria-disabled')) !== 'true') await less.click();
  };
  await press('Giri');
  for (const [exercise, reps] of Object.entries(amounts)) {
    const head = page.locator('.pre-head', { hasText: exercise }).first();
    await head.click();
    const stepper = page.getByRole('group', { name: 'Volte' });
    const output = stepper.locator('output');
    while (Number(await output.textContent()) > reps) await button(page, 'Volte: meno').click();
    await head.click();
  }
}

async function switchOn(page: Page) {
  await coachSwitch(page).click();
  await expect(page.getByText('Coach pronto.')).toBeVisible({ timeout: 60_000 });
}

/** Salta il conto iniziale: la prima serie aspetta la posizione. */
async function begin(page: Page) {
  await button(page, 'Inizia').click();
  await page.waitForTimeout(700);
  await button(page, 'Salta preparazione').click();
}

/** La serie è partita: c'è la sagoma. */
const inSet = (page: Page) => expect(page.locator('.coach-mini svg')).toBeVisible();

async function rep(page: Page, low: Body = 'low', up: Body = 'standing') {
  await page.waitForTimeout(800);
  await fake(page, { body: low });
  await page.waitForTimeout(800);
  await fake(page, { body: up });
}

const start = async (page: Page, query = '?coach=1') => {
  await install(page);
  await page.goto(`./${query}`);
};

test('REQ-COA-06: senza la scelta di visibilità non cambia niente', async ({ page, context }) => {
  const urls: string[] = [];
  context.on('request', (r) => urls.push(r.url()));
  await start(page, '');
  await details(page);
  await expect(page.getByRole('switch')).toHaveCount(0);
  await expect(page.getByTestId('duration')).not.toContainText('circa');
  await shorten(page);
  await button(page, 'Inizia').click();
  await expect(name(page)).toHaveText('Preparati');
  expect(urls.filter((url) => url.includes('/coach/'))).toEqual([]);
  expect(await read(page, 'asked')).toBe(0);
});

test('T-935: la scelta di visibilità resta e si toglie; solo dove previsto', async ({ page }) => {
  await start(page);
  await details(page);
  await expect(coachSwitch(page)).not.toBeChecked();
  // Senza indirizzo, la scelta resta.
  await page.goto('./');
  await button(page, 'Tutti gli allenamenti').click();
  await page.locator('.all-row', { hasText: 'Circuito classico' }).click();
  await expect(coachSwitch(page)).toBeVisible();
  // Un altro livello: niente interruttore.
  await page.goBack();
  await page.goBack();
  await pickLevel(page, 'Principiante');
  await button(page, 'Tutti gli allenamenti').click();
  await page.locator('.all-row', { hasText: 'Circuito classico' }).click();
  await expect(page.getByRole('switch')).toHaveCount(0);
  // Un altro allenamento: niente interruttore.
  await page.goBack();
  await page.goBack();
  await pickLevel(page, 'Intermedio');
  await button(page, 'Tutti gli allenamenti').click();
  await page.locator('.all-row', { hasText: 'Corpo intero rapido' }).click();
  await expect(page.getByRole('switch')).toHaveCount(0);
  await page.goto('./?coach=0');
  await details(page);
  await expect(page.getByRole('switch')).toHaveCount(0);
});

test('REQ-COA-06: accensione, poi senza rete; una sola fotocamera, nessun altro sito', async ({
  page,
  context,
}) => {
  test.slow();
  const urls: string[] = [];
  context.on('request', (r) => urls.push(r.url()));
  await start(page);
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.reload();
  await details(page);
  await shot(page, '01-spento');
  await checkScreen(page, 'spento');
  const { origin } = new URL(page.url());

  // Lo scaricamento rallentato si può annullare.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await context.route('**/coach/pose_landmarker_full.task', async (route) => {
    await held;
    await route.continue().catch(() => {});
  });
  await coachSwitch(page).click();
  await expect(page.getByText(/Scarico il Coach: \d+ di 21 MB/)).toBeVisible();
  await expect(button(page, 'Inizia')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByTestId('duration')).toContainText('circa');
  await shot(page, '02-scaricamento');
  await checkScreen(page, 'scaricamento');
  await button(page, 'Inizia').click({ force: true });
  await expect(page.getByRole('switch')).toBeVisible();
  await button(page, 'Annulla').click();
  await expect(coachSwitch(page)).not.toBeChecked();
  await expect(page.getByTestId('duration')).not.toContainText('circa');
  expect(await camera(page)).toEqual(['ended']);
  release();
  await context.unroute('**/coach/pose_landmarker_full.task');

  await switchOn(page);
  await shot(page, '03-pronto');
  await checkScreen(page, 'pronto');
  expect(await camera(page)).toEqual(['ended', 'live']);
  // Spento: la fotocamera si chiude.
  await coachSwitch(page).click();
  expect(await camera(page)).toEqual(['ended', 'ended']);

  // Senza rete: l'app si riapre e il Coach si accende dai file già scaricati.
  await context.setOffline(true);
  await page.reload();
  await button(page, 'Tutti gli allenamenti').click();
  await page.locator('.all-row', { hasText: 'Gambe e glutei' }).click();
  await expect(coachSwitch(page)).not.toBeChecked();
  await switchOn(page);
  // Uscendo dai dettagli la fotocamera si spegne.
  await page.goBack();
  await expect.poll(() => camera(page)).toEqual(['ended']);
  expect(urls.filter((u) => !u.startsWith(origin) && !/^(blob|data):/.test(u))).toEqual([]);
});

test('REQ-COA-06: il rilevamento vero parte dai file scaricati e analizza i fotogrammi', async ({
  page,
}) => {
  test.slow();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./?coach=1');
  await details(page);
  await shorten(page);
  await switchOn(page);
  await begin(page);
  // L'immagine finta non ha persone: la risposta arriva dal modello vero.
  await expect(message(page)).toHaveText('Non ti vedo', { timeout: 60_000 });
  // Oltre l'attesa del guasto la serie è ancora contata: le analisi arrivano.
  await page.waitForTimeout(7000);
  await expect(page.locator('.coach-mirror')).toBeVisible();
  expect(errors).toEqual([]);
});

test('T-935: permesso negato e rete assente, poi si parte senza Coach', async ({
  page,
  context,
}) => {
  await start(page);
  await details(page);
  await fake(page, { denied: true });
  await coachSwitch(page).click();
  await expect(page.getByRole('alert')).toContainText('Non hai dato il permesso');
  await expect(page.getByRole('alert')).toContainText('Puoi iniziare senza Coach.');
  await expect(coachSwitch(page)).not.toBeChecked();
  await shot(page, '04-permesso-negato');
  await checkScreen(page, 'permesso negato');

  await fake(page, { denied: false });
  await context.route('**/coach/**', (route) => route.abort());
  await button(page, 'Riprova').click();
  await expect(page.getByRole('alert')).toContainText('Non riesco a scaricare il Coach.');
  await shot(page, '05-senza-rete');
  expect(await camera(page)).toEqual(['ended']);

  // File diversi da quelli attesi (app vecchia dopo una messa online).
  await context.unroute('**/coach/**');
  await context.route('**/coach/**', (route) => route.fulfill({ body: 'altro' }));
  await button(page, 'Riprova').click();
  await expect(page.getByRole('alert')).toContainText('Chiudi l’app, riaprila');

  await shorten(page);
  await begin(page);
  await expect(name(page)).toHaveText('Squat');
  await expect(sub(page)).toHaveCount(0);
  await expect(page.locator('.coach-mirror')).toHaveCount(0);
});

test('REQ-COA-01/02/03/04: allenamento completo con Gambe e glutei', async ({ page }) => {
  test.slow();
  await start(page);
  await details(page);
  await shorten(page, { Squat: 3, 'Affondi sul posto': 2 });
  await switchOn(page);
  await fake(page, { gone: true });
  await begin(page);

  // Posizione: specchio grande, guida piccola, che cosa manca, voce.
  await expect(message(page)).toHaveText('Non ti vedo');
  await expect(count(page)).toHaveText('3');
  await expect(page.locator('.coach-video')).toBeVisible();
  await expect
    .poll(() => said(page))
    .toContain('Scuòt, 3 volte. Mettiti in piedi davanti al telefono.');
  await shot(page, '06-posizione');
  await checkScreen(page, 'posizione');
  await fake(page, { gone: false });

  // Via: sagoma, nessun video.
  await inSet(page);
  await expect(page.locator('video:visible:not(.coach-source)')).toHaveCount(0);
  await expect(sub(page)).toHaveText('Via!');
  expect(await said(page)).toContain('Via');
  await shot(page, '07-serie');
  await checkScreen(page, 'serie');
  // Il tempo non conta: dopo qualche secondo il numero è fermo.
  await page.waitForTimeout(3000);
  await expect(count(page)).toHaveText('3');
  await rep(page);
  await expect(count(page)).toHaveText('2');
  await rep(page);
  await expect(count(page)).toHaveText('1');
  expect(await said(page)).toEqual(expect.arrayContaining(['due', 'ultima']));
  await rep(page);

  // La serie finisce con le ripetizioni. Gli affondi dopo.
  await expect(name(page)).toHaveText('Affondi sul posto (split squat)');
  await button(page, 'Salta esercizio').click();
  await inSet(page);
  await expect(sub(page)).toHaveText('Via! Fai il passo.');
  await rep(page);
  await rep(page);

  // Il resto a tempo, detto e scritto.
  await expect.poll(() => said(page)).toContain('Polpacci su una gamba. A tempo: non ti conto');
  await button(page, 'Salta esercizio').click();
  await expect(sub(page)).toHaveText('A tempo: non ti conto');
  await shot(page, '08-a-tempo');
  await checkScreen(page, 'a tempo');
  await button(page, 'Salta esercizio').click();
  await button(page, 'Salta esercizio').click();
  await button(page, 'Salta esercizio').click();

  // Riepilogo e domanda facoltativa; la fotocamera è spenta.
  await expect(page.getByRole('heading', { name: 'Il conto era giusto?' })).toBeVisible();
  await expect(page.getByText('Negli affondi possono contare anche i mezzi.')).toBeVisible();
  expect(await camera(page)).toEqual(['ended']);
  expect(await read(page, 'asked')).toBe(1);
  await button(page, 'No').click();
  await expect(button(page, 'No')).toHaveAttribute('aria-pressed', 'true');
  await shot(page, '09-riepilogo');
  await checkScreen(page, 'riepilogo');
  await button(page, 'Fine').click();
  await button(page, 'Storico').click();
  await expect(page.getByText('Gambe e glutei')).toBeVisible();
});

test('REQ-COA-02/03: flessioni, uscita e rientro, pausa in ogni fase, Ricomincia', async ({
  page,
}) => {
  test.slow();
  await start(page);
  await details(page, 'Circuito classico');
  await shorten(page, { Squat: 3, Flessioni: 3 });
  await switchOn(page);
  await fake(page, { gone: true });
  await begin(page);

  // Pausa in posizione: nessun conteggio, e il pronto non si perde.
  await button(page, 'Pausa').click();
  await fake(page, { gone: false });
  await page.waitForTimeout(2000);
  await shot(page, '10-pausa');
  await resume(page);
  await inSet(page);
  await rep(page);
  await expect(count(page)).toHaveText('2');

  // Fuori di lato: bordo subito, poi specchio; il conto resta fermo.
  await fake(page, { dx: 0.47 });
  await expect(page.getByTestId('edge')).toBeVisible();
  await expect(page.getByTestId('edge')).toHaveClass(/coach-edge-left/);
  await shot(page, '11-bordo');
  await expect(message(page)).toHaveText('Spostati a destra.');
  await expect.poll(() => said(page)).toContain('Non ti vedo tutto. Spostati a destra.');
  await shot(page, '12-fuori');
  await checkScreen(page, 'fuori');
  await expect(count(page)).toHaveText('2');
  await fake(page, { dx: 0 });
  await inSet(page);
  await expect.poll(() => said(page)).toContain('Ti vedo. Riprendi.');

  // Pausa a serie aperta, ed esco durante la pausa: alla ripresa risulto perso.
  await button(page, 'Pausa').click();
  await fake(page, { gone: true });
  await page.waitForTimeout(1000);
  await resume(page);
  await expect(message(page)).toHaveText('Torna nell’inquadratura.');
  await fake(page, { gone: false });
  await inSet(page);
  await expect(count(page)).toHaveText('2');

  // Un movimento completo mentre corre il conto dopo "Riprendi" non vale (REQ-COA-02).
  await button(page, 'Pausa').click();
  await button(page, 'Riprendi').click();
  await rep(page);
  await expect(page.locator('.run-resume')).toHaveCount(0);
  await inSet(page);
  await expect(count(page)).toHaveText('2');

  // Senza ripetizioni per 8 s si dice quante mancano.
  await expect.poll(() => said(page), { timeout: 15_000 }).toContain('Ne mancano 2.');

  // Ricomincia: di nuovo la posizione, con un conto nuovo.
  await button(page, 'Pausa').click();
  await button(page, 'Ricomincia esercizio').click();
  await fake(page, { gone: true });
  await resume(page);
  await expect(count(page)).toHaveText('3');
  await expect(page.locator('.coach-mirror')).toBeVisible();
  await fake(page, { gone: false });
  await inSet(page);
  await rep(page);
  await rep(page);
  // Manca l'ultima e sto fermo: dopo 5 s la serie è completa.
  await expect(name(page)).toHaveText('Flessioni', { timeout: 15_000 });
  await fake(page, { body: 'plank' });
  await button(page, 'Salta esercizio').click();
  await inSet(page);
  await expect(page.locator('.coach-mini svg')).toHaveClass(/floor/);
  await shot(page, '13-flessioni');
  await checkScreen(page, 'flessioni');
  await rep(page, 'dip', 'plank');
  await expect(count(page)).toHaveText('2');

  await button(page, 'Pausa').click();
  await button(page, 'Termina allenamento').click();
  await button(page, 'Sì, termina').click();
  await expect(page.locator('.summary-state')).toHaveText('Interrotto');
  expect(await camera(page)).toEqual(['ended']);
  expect(await read(page, 'asked')).toBe(1);
});

test('REQ-COA-02: 40 s senza posizione, due volte: a tempo e poi Coach spento', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await start(page);
  await details(page);
  await shorten(page, { Squat: 3, 'Affondi sul posto': 2 });
  await switchOn(page);
  await fake(page, { gone: true });
  await begin(page);
  await expect(sub(page)).toHaveText('A tempo: non ti conto', { timeout: 50_000 });
  expect(await said(page)).toContain('A tempo: non ti conto');
  await shot(page, '14-passato-a-tempo');
  expect(await camera(page)).toEqual(['live']);
  await button(page, 'Salta esercizio').click();
  await button(page, 'Salta esercizio').click();
  await expect(page.locator('.coach-mirror')).toBeVisible();
  await expect(sub(page)).toHaveText('Coach spento', { timeout: 50_000 });
  expect(await said(page)).toContain('Coach spento');
  expect(await camera(page)).toEqual(['ended']);
  await shot(page, '15-coach-spento');
  await button(page, 'Salta esercizio').click();
  await button(page, 'Salta esercizio').click();
  await expect(name(page)).toHaveText('Polpacci su una gamba');
  await expect(sub(page)).toHaveCount(0);
});

test('T-935: fotocamera persa, anche in pausa; rilevamento muto', async ({ page }) => {
  test.slow();
  await start(page);
  await details(page);
  await shorten(page, { Squat: 3, 'Affondi sul posto': 2 });
  await switchOn(page);
  await begin(page);
  await inSet(page);
  // Il rilevamento non risponde più: dopo alcuni secondi la serie va a tempo.
  await fake(page, { mute: true });
  await expect(sub(page)).toHaveText('A tempo: non ti conto', { timeout: 15_000 });
  await fake(page, { mute: false });
  // La fotocamera si perde in pausa: alla serie contata successiva si rinuncia.
  await button(page, 'Pausa').click();
  await page.evaluate(() =>
    (window as unknown as Win).fake.streams[0]!.getTracks()[0]!.dispatchEvent(new Event('ended')),
  );
  await button(page, 'Salta esercizio').click();
  await button(page, 'Riprendi').click();
  await button(page, 'Salta esercizio').click();
  await expect(sub(page)).toHaveText('La fotocamera si è chiusa. Coach spento');
  expect(await camera(page)).toEqual(['ended']);
});

test('T-935: errore del rilevamento: la serie va a tempo', async ({ page }) => {
  test.slow();
  await start(page);
  await details(page);
  await shorten(page);
  await switchOn(page);
  await begin(page);
  await inSet(page);
  await fake(page, { broken: true });
  await expect(sub(page)).toHaveText('Il rilevamento si è fermato. A tempo: non ti conto');
  expect(await camera(page)).toEqual(['ended']);
});

test('T-935: schermate del Coach a 360x640 e in orizzontale, chiaro e scuro', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
  test.setTimeout(150_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // A schermo intero la finestra non si ridimensiona.
  await page.addInitScript(() => void (Element.prototype.requestFullscreen = async () => {}));
  await start(page);
  await details(page, 'Circuito classico');
  await shorten(page, { Squat: 3 });
  const sizes = [
    [360, 640],
    [640, 360],
  ] as const;
  const each = async (label: string) => {
    for (const colorScheme of ['dark', 'light'] as const) {
      for (const [width, height] of sizes) {
        await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(200);
        await shot(page, `${label}-${colorScheme}-${width}x${height}`);
        await checkScreen(page, `${label} ${colorScheme} ${width}x${height}`);
      }
    }
  };
  await each('spento');
  await switchOn(page);
  await each('pronto');
  await fake(page, { gone: true });
  await begin(page);
  await each('posizione');
  await fake(page, { gone: false });
  await inSet(page);
  await each('serie');
  await fake(page, { dx: 0.47 });
  await expect(page.getByTestId('edge')).toBeVisible();
  await expect(page.locator('.coach-mirror')).toBeVisible();
  await each('fuori');
  await fake(page, { dx: 0 });
  await inSet(page);
  await rep(page);
  await expect(count(page)).toHaveText('2');
  // Squat e flessioni saltati: poi il superman, che va a tempo.
  await button(page, 'Salta esercizio').click();
  await expect(message(page)).toHaveText('Mettiti in appoggio.', { timeout: 20_000 });
  await button(page, 'Salta esercizio').click();
  await expect(sub(page)).toHaveText('A tempo: non ti conto', { timeout: 20_000 });
  await each('a-tempo');
  await button(page, 'Pausa').click();
  await button(page, 'Termina allenamento').click();
  await button(page, 'Sì, termina').click();
  await expect(page.getByRole('heading', { name: 'Il conto era giusto?' })).toBeVisible();
  await each('riepilogo');
  // Anche in orizzontale "Fine" si vede senza scorrere (l'ultima misura è 640x360).
  await page.evaluate(() => document.querySelector('main')!.scrollTo(0, 0));
  await expect(button(page, 'Fine')).toBeInViewport({ ratio: 1 });
});

test('revisione T-935: errore in vista in orizzontale, bordo, sagoma larga, annulla e riaccendi', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
  test.setTimeout(150_000);
  await page.addInitScript(() => void (Element.prototype.requestFullscreen = async () => {}));
  await page.setViewportSize({ width: 863, height: 360 });
  await start(page);
  await details(page);
  await shorten(page);

  // 5: il messaggio e "Riprova" si vedono senza scorrere a mano.
  await fake(page, { denied: true });
  await coachSwitch(page).click();
  // 0,99: il riquadro cade a frazioni di pixel.
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 0.99 });
  await expect(button(page, 'Riprova')).toBeInViewport({ ratio: 0.99 });
  await shot(page, '16-errore-orizzontale');
  await fake(page, { denied: false });

  // 4: annullato e riacceso subito, il Coach parte lo stesso.
  await button(page, 'Riprova').click();
  await button(page, 'Annulla').click();
  await switchOn(page);

  // 3: fotocamera persa da pronto: niente "Coach pronto", e si riprova.
  await page.evaluate(() =>
    (window as unknown as Win).fake.streams
      .at(-1)!
      .getTracks()[0]!
      .dispatchEvent(new Event('ended')),
  );
  await expect(page.getByRole('alert')).toContainText('La fotocamera si è chiusa.');
  await expect(page.getByText('Coach pronto.')).toHaveCount(0);
  await button(page, 'Riprova').click();
  await expect(page.getByText('Coach pronto.')).toBeVisible({ timeout: 60_000 });

  await begin(page);
  await inSet(page);
  // 7: il bordo acceso non copre testo, numero o pulsanti.
  for (const [width, height] of [
    [360, 640],
    [412, 915],
    [863, 360],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const dx of [0.47, -0.47]) {
      await fake(page, { dx });
      await expect(page.getByTestId('edge')).toBeVisible();
      await expect(page.locator('.coach-mirror')).toBeVisible();
      const covered = await page.evaluate(() => {
        const edge = document.querySelector('.coach-edge')!.getBoundingClientRect();
        const main = document.querySelector('main')!;
        return [...main.querySelectorAll('button, .run-meta span, .run-count, .coach-title *')]
          .map((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            const r = (el.tagName === 'BUTTON' ? el : range).getBoundingClientRect();
            const hit = r.left < edge.right && r.right > edge.left;
            return hit ? `${el.className} ${el.textContent}` : '';
          })
          .filter(Boolean);
      });
      expect(covered, `${width}x${height} ${dx}`).toEqual([]);
      await fake(page, { dx: 0 });
      await inSet(page);
    }
  }

  // 8: con l'immagine orizzontale il riquadro è largo e la persona lo riempie.
  await page.setViewportSize({ width: 360, height: 640 });
  await page.evaluate(() => {
    const video = document.querySelector<HTMLVideoElement>('video.coach-source')!;
    Object.defineProperty(video, 'videoWidth', { value: 640, configurable: true });
    Object.defineProperty(video, 'videoHeight', { value: 360, configurable: true });
  });
  await expect(page.locator('.coach-mini svg')).toHaveClass(/wide/);
  const box = (await page.locator('.coach-mini').boundingBox())!;
  expect(box.width).toBeGreaterThan(box.height * 1.6);
  const person = (await page.locator('.coach-mini svg').evaluate((svg) => {
    const paths = [...svg.querySelectorAll('path')].map((p) => p.getBoundingClientRect());
    return Math.max(...paths.map((r) => r.bottom)) - Math.min(...paths.map((r) => r.top));
  })) as number;
  expect(person / box.height).toBeGreaterThan(0.5);
  await shot(page, '17-immagine-orizzontale');
});

test('D-098: in attesa il tocco non fa nulla; a serie aperta chiude, anche fuori inquadratura', async ({
  page,
}) => {
  test.slow();
  await page.addInitScript(() => {
    navigator.vibrate = () => {
      document.documentElement.dataset['buzz'] =
        `${Number(document.documentElement.dataset['buzz'] ?? 0) + 1}`;
      return true;
    };
  });
  const buzzes = () => page.evaluate(() => Number(document.documentElement.dataset['buzz'] ?? 0));
  const finish = button(page, /completa la serie/);
  await start(page);
  await details(page);
  await shorten(page, { Squat: 3 });
  await switchOn(page);
  await fake(page, { gone: true });
  await begin(page);
  await expect(message(page)).toHaveText('Non ti vedo');
  // La presentazione e l'avviso sono detti: da qui niente di nuovo.
  await expect.poll(() => said(page)).toContain('Non ti vedo');
  const before = [(await said(page)).length, await buzzes()];
  await expect(finish).toHaveCount(0);
  await message(page).click();
  await count(page).click();
  await page.locator('.coach-view').click();
  await page.waitForTimeout(1000);
  await expect(message(page)).toHaveText('Non ti vedo');
  await expect(count(page)).toHaveText('3');
  expect([(await said(page)).length, await buzzes()]).toEqual(before);
  await button(page, 'Pausa').click();
  await button(page, 'Riprendi').click();
  await expect(message(page)).toBeVisible();

  // Serie aperta, poi fuori dall'inquadratura: lo specchio torna e il tocco chiude la serie.
  await fake(page, { gone: false });
  await inSet(page);
  await expect(finish).toBeVisible();
  await fake(page, { gone: true });
  await expect(message(page)).toContainText('Torna nell’inquadratura', { timeout: 15_000 });
  await message(page).click();
  await expect(message(page)).toBeHidden();
  await expect(finish).toHaveCount(0);

  // La serie contata dopo aspetta di nuovo, e "Salta" la passa.
  await expect(message(page)).toBeVisible({ timeout: 30_000 });
  await message(page).click();
  await expect(message(page)).toBeVisible();
  await button(page, 'Salta esercizio').click();
  await expect(message(page)).toBeHidden();
});
