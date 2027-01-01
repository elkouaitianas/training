/// <reference lib="dom" />
import { expect, test, type BrowserContextOptions, type Page } from '@playwright/test';

/* Pagina di prova `session`: 3 s di avvio, poi flessioni (10 rip., 24 s) e squat (20 s) per 2 giri,
 * transizione 5 s, riposo tra i giri 20 s (15 s di riposo e 5 s di transizione). */

/** Voci dello storico lette da IndexedDB, senza passare dal codice dell'app. */
const readHistory = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const open = indexedDB.open('home-workout-prova');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          // Finché l'app non ha scritto, il database può non esistere ancora.
          if (!open.result.objectStoreNames.contains('history')) {
            open.result.close();
            resolve([]);
            return;
          }
          const all = open.result.transaction('history').objectStore('history').getAll();
          all.onerror = () => reject(all.error);
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result as Record<string, unknown>[]);
          };
        };
      }),
  );

/** Elemento dello strato sotto: ogni testo della schermata esiste anche nello strato sopra. */
const ui = (page: Page, selector: string) => page.locator(`.l-empty ${selector}`);

/** Data dell'orologio finto al tocco su "Inizia". */
const STARTED_AT = '2026-03-01T09:00:10Z';

/** Orologio fermo; `at(ms)` porta il tempo a `ms` dopo il tocco su "Inizia". */
async function startSession(page: Page, query = '', first = '3') {
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto(`./?fixture=session${query}`);
  await page.clock.pauseAt(new Date(STARTED_AT));
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(ui(page, '.run-count')).toHaveText(first);
  let now = 0;
  return async (ms: number) => {
    await page.clock.runFor(ms - now);
    now = ms;
  };
}

/** "Riprendi" durante un esercizio: 3 s di conto, poi il motore riparte (D-101). */
async function resume(page: Page) {
  await page.getByRole('button', { name: 'Riprendi' }).click();
  await expect(page.locator('.run-resume')).toBeVisible();
  await page.clock.runFor(3016); // il primo fotogramma dopo i 3 s
  await expect(page.locator('.run-resume')).toHaveCount(0);
}

/** Numero, nome e riga sotto il nome ('' se assente). */
async function expectScreen(page: Page, count: string, name: string, sub = '') {
  await expect(ui(page, '.run-count')).toHaveText(count);
  await expect(ui(page, '.run-name')).toHaveText(name);
  await expect(ui(page, '.run-sub')).toHaveText(sub ? [sub] : []);
}

/** Tono del riposo e figura del prossimo esercizio (REQ-RUN-05). */
async function expectTransitionLook(page: Page, next: string) {
  await expect(page.locator('.l-empty')).toHaveAttribute('data-tone', 'rest');
  const figure = ui(page, '.run-figure svg');
  await expect(figure).toHaveAccessibleName(next);
  await expect(figure.locator('path[data-part="legN"]')).toBeVisible();
}

/** Coordinate della figura in uno strato: cambiano se l'animazione avanza. */
const figurePose = (page: Page, layer = 'empty') =>
  page
    .locator(`.l-${layer} .run-figure path`)
    .evaluateAll((paths) => paths.map((path) => path.getAttribute('d')).join(';'));

test('REQ-RUN-03: le ripetizioni avanzano da sole al tempo stimato (24 s)', async ({ page }) => {
  const at = await startSession(page);
  // Avvio 3 s, poi 10 ripetizioni da 2,4 s: la fine è a 27 s.
  await at(26_900);
  await expectScreen(page, '1', 'Flessioni');
  await at(27_100);
  await expectScreen(page, '5', 'Squat', 'Preparati: 20 secondi');
});

test('REQ-RUN-03, REQ-RUN-04, REQ-RUN-05, REQ-RUN-06, REQ-RUN-07, REQ-RUN-15, REQ-HIST-01: workout completo e riepilogo', async ({
  page,
}) => {
  test.slow();
  const at = await startSession(page);
  const meta = ui(page, '.run-meta');
  const word = ui(page, '.run-orb');
  const skip = page.getByRole('button', { name: /^Salta/ });

  await at(1500);
  await expectScreen(page, '2', 'Preparati', 'Dopo: Flessioni, 10 volte');
  await expect(page.getByRole('button')).toHaveCount(2);
  await at(2900);
  await expect(ui(page, '.run-count')).toHaveText('1');

  // Esercizio a ripetizioni: non finisce da solo prima del tocco (REQ-RUN-03).
  await at(3100);
  await expectScreen(page, '10', 'Flessioni');
  await expect(meta).toHaveText('Giro 1 di 200:03');
  // Prima di un minuto e senza esercizi completati non si scrive nulla (REQ-HIST-01).
  expect(await readHistory(page)).toEqual([]);
  await at(10_000);
  await expectScreen(page, '8', 'Flessioni');
  await ui(page, '.run-count').click();
  await expectScreen(page, '5', 'Squat', 'Preparati: 20 secondi');
  // Transizione: colore, figura animata del prossimo esercizio, durata 5 s (REQ-RUN-05).
  await expectTransitionLook(page, 'Squat');
  // Il primo esercizio completato crea la voce, con l'ora della partenza.
  await expect
    .poll(() => readHistory(page))
    .toMatchObject([
      {
        workoutId: 'prova-sessione',
        workoutName: 'Prova sessione',
        startedAt: Date.parse(STARTED_AT),
        completed: false,
      },
    ]);
  const firstPose = await figurePose(page);
  await at(11_300);
  await expectScreen(page, '4', 'Squat', 'Preparati: 20 secondi');
  expect(await figurePose(page)).not.toBe(firstPose);
  // I due strati mostrano la stessa posa.
  expect(await figurePose(page, 'full')).toBe(await figurePose(page));
  await at(14_900);
  await expectScreen(page, '1', 'Squat', 'Preparati: 20 secondi');

  // Esercizio a tempo: conto alla rovescia e passaggio automatico (REQ-RUN-04).
  await at(15_100);
  await expectScreen(page, '20', 'Squat');
  await at(30_500);
  await expectScreen(page, '5', 'Squat');

  // Riposo con respiro guidato (REQ-RUN-06, 07).
  await at(35_100);
  await expectScreen(page, '15', 'Riposo', 'Dopo: Flessioni, 10 volte');
  await expect(word).toHaveText('Inspira');
  await expect(skip).toHaveAccessibleName('Salta riposo');
  await at(39_100);
  await expect(word).toHaveText('Espira');
  await at(43_100);
  await expect(word).toHaveText('Inspira');
  await at(49_900);
  await expectScreen(page, '1', 'Riposo', 'Dopo: Flessioni, 10 volte');

  // Ultimi 5 s: la schermata è la transizione (REQ-RUN-07).
  await at(50_100);
  await expectScreen(page, '5', 'Flessioni', 'Preparati: 10 volte');
  await expectTransitionLook(page, 'Flessioni');
  await expect(word).toHaveCount(0);
  await expect(skip).toHaveAccessibleName('Salta esercizio');

  await at(55_100);
  await expectScreen(page, '10', 'Flessioni');
  await expect(meta).toHaveText('Giro 2 di 200:55');
  await at(64_000);
  await ui(page, '.run-count').click();
  await expectScreen(page, '5', 'Squat', 'Preparati: 20 secondi');
  await at(88_900);
  await expectScreen(page, '1', 'Squat');
  await at(89_100);

  await expect(page.locator('.summary-state')).toHaveText('Completato');
  await expect.poll(async () => (await readHistory(page))[0]?.completed).toBe(true);
  const history = await readHistory(page);
  expect(history).toHaveLength(1);
  const entry = history[0]!;
  expect(entry).toMatchObject({
    startedAt: Date.parse(STARTED_AT),
    exercisesCompleted: 4,
    roundsCompleted: 2,
    completed: true,
  });
  expect(entry.durationMs).toBeCloseTo(89_000, -1);
  // I valori a schermo sono quelli salvati (REQ-RUN-15).
  const seconds = Math.floor(Math.round(entry.durationMs as number) / 1000);
  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  await expect(page.locator('.summary-time')).toHaveText(`Durata ${mm}:${ss}`);
  await expect(page.locator('.summary-counts')).toHaveText(
    `${String(entry.roundsCompleted)} giri, ${String(entry.exercisesCompleted)} esercizi`,
  );

  // "Fine" torna alla partenza; la voce resta dopo il ricaricamento (REQ-HIST-01).
  await page.getByRole('button', { name: 'Fine' }).click();
  await expect(page.getByRole('button', { name: 'Inizia' })).toBeVisible();
  await page.reload();
  expect(await readHistory(page)).toEqual(history);
});

/** Riquadri di tutto ciò che sta intorno al numero, e corpo del numero. */
const around = (page: Page) =>
  page.evaluate(() => ({
    size: getComputedStyle(document.querySelector('.l-empty .run-count')!).fontSize,
    boxes: ['.run-meta', '.run-namebox', '.run-stage', '.run-controls'].map((selector) => {
      const { x, y, width, height } = document
        .querySelector(`.l-empty ${selector}`)!
        .getBoundingClientRect();
      return [x, y, width, height];
    }),
  }));

test('REQ-RUN-03, REQ-RUN-02, REQ-ANI-04: il numero scende, anche dopo pausa e "Ricomincia esercizio"', async ({
  page,
}) => {
  const at = await startSession(page);
  const finish = page.getByRole('button', { name: FINISH });
  // Flessioni dalle 3 s: ripetizioni da 2,4 s.
  await at(3100);
  await expectScreen(page, '10', 'Flessioni');
  const atTen = await around(page);
  await at(5300);
  await expectScreen(page, '10', 'Flessioni');
  await at(5500);
  await expectScreen(page, '9', 'Flessioni');
  // Da due cifre a una: nulla si sposta.
  expect(await around(page)).toEqual(atTen);
  await expect(finish).toHaveText('9');

  // Dieci secondi di pausa: alla ripresa il numero è lo stesso e la ripetizione finisce.
  await page.getByRole('button', { name: 'Pausa' }).click();
  await at(15_500);
  await resume(page);
  await expectScreen(page, '9', 'Flessioni');
  await at(17_700);
  await expectScreen(page, '9', 'Flessioni');
  await at(17_900);
  await expectScreen(page, '8', 'Flessioni');

  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.getByRole('button', { name: 'Ricomincia esercizio' }).click();
  // Resta in pausa (REQ-RUN-09).
  await resume(page);
  await expectScreen(page, '10', 'Flessioni');
  await at(20_500);
  await expectScreen(page, '9', 'Flessioni');
  // Il tocco anticipato chiude la serie come prima.
  await finish.click();
  await expectScreen(page, '5', 'Squat', 'Preparati: 20 secondi');
});

/** Frazione dell'altezza coperta dal colore pieno, contata sui pixel del bordo sinistro. */
async function filled(page: Page, color: string) {
  const { height } = page.viewportSize()!;
  const png = await page.screenshot({
    clip: { x: 2, y: 0, width: 1, height },
    scale: 'css',
  });
  const column = await page.evaluate(async (data) => {
    const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
    const image = await createImageBitmap(blob);
    const context = new OffscreenCanvas(1, image.height).getContext('2d')!;
    context.drawImage(image, 0, 0);
    const rgba = context.getImageData(0, 0, 1, image.height).data;
    return Array.from({ length: image.height }, (_, i) =>
      [...rgba.slice(i * 4, i * 4 + 3)].map((c) => c.toString(16).padStart(2, '0')).join(''),
    );
  }, png.toString('base64'));
  return column.filter((pixel) => pixel === color).length / column.length;
}

const WORK = '1d3fbf';
const REST = '8f3313';

test('REQ-RUN-18: in esercizio il colore si svuota, nel riposo si riempie, ± 1%', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  const at = await startSession(page);
  // Conto iniziale di 3 s: da vuoto a pieno.
  await at(1500);
  expect(Math.abs((await filled(page, REST)) - 0.5)).toBeLessThanOrEqual(0.01);
  await at(3100);
  await ui(page, '.run-count').click();
  // Squat di 20 s dalle 8,1 s: a un quarto resta il 75%, a tre quarti il 25%.
  await at(13_100);
  expect(Math.abs((await filled(page, WORK)) - 0.75)).toBeLessThanOrEqual(0.01);
  await at(23_100);
  expect(Math.abs((await filled(page, WORK)) - 0.25)).toBeLessThanOrEqual(0.01);
  // Riposo di 15 s e transizione di 5 s dalle 28,1 s: un solo riempimento di 20 s.
  for (const [ms, value] of [
    [33_100, 0.25],
    [42_900, 0.74],
    [43_300, 0.76],
    [47_100, 0.95],
  ] as const) {
    await at(ms);
    expect(Math.abs((await filled(page, REST)) - value)).toBeLessThanOrEqual(0.01);
  }
});

test('REQ-RUN-03, REQ-RUN-08: con il colore pieno il tocco chiude le ripetizioni; Pausa e Salta rispondono', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  const at = await startSession(page);
  await at(3050);
  // Inizio dell'esercizio: il colore copre tutto lo schermo.
  expect(await filled(page, WORK)).toBeGreaterThanOrEqual(0.99);
  await page.getByRole('button', { name: 'Pausa' }).click();
  await expect(page.locator('h1')).toHaveText('In pausa');
  await resume(page);
  const { width, height } = page.viewportSize()!;
  await page.mouse.click(width / 2, height / 3);
  await expectScreen(page, '5', 'Squat', 'Preparati: 20 secondi');
  await at(8200);
  expect(await filled(page, WORK)).toBeGreaterThanOrEqual(0.98);
  await page.getByRole('button', { name: 'Salta esercizio' }).click();
  await expectScreen(page, '15', 'Riposo', 'Dopo: Flessioni, 10 volte');
});

test('REQ-NFR-05: la pressione di un pulsante si vede anche sotto il colore', async ({ page }) => {
  await page.goto('./?fixture=reps&progress=0');
  const box = (await page.getByRole('button', { name: 'Pausa' }).boundingBox())!;
  const shot = () => page.screenshot({ clip: box });
  const before = await shot();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  expect((await shot()).equals(before)).toBe(false);
  await page.mouse.up();
  await page.mouse.move(0, 0);
  expect((await shot()).equals(before)).toBe(true);
});

test('REQ-PRE-04: il conto iniziale dura 10 s e riempie il colore', async ({ page }) => {
  const at = await startSession(page, '&countdown=10', '10');
  await expectScreen(page, '10', 'Preparati', 'Dopo: Flessioni, 10 volte');
  await at(5100);
  await expectScreen(page, '5', 'Preparati', 'Dopo: Flessioni, 10 volte');
  await expect(page.locator('.l-full')).toHaveAttribute(
    'style',
    /inset\((49|50)(\.\d+)?% 0px 0px\)/,
  );
  await at(9900);
  await expect(ui(page, '.run-count')).toHaveText('1');
  await at(10_100);
  await expectScreen(page, '10', 'Flessioni');
});

test.describe('doppio tocco su "Inizia"', () => {
  test.use({ hasTouch: true, viewport: { width: 412, height: 915 } });

  test('REQ-PRE-04: il secondo tocco non salta la preparazione', async ({ page }) => {
    await page.clock.install();
    await page.goto('./');
    await page.getByRole('button', { name: 'Vedi esercizi' }).click();
    await expect(page.locator('.prestart')).toBeVisible();
    const start = page.getByRole('button', { name: 'Inizia' });
    await start.scrollIntoViewIfNeeded();
    const box = (await start.boundingBox())!;
    // Vicino al bordo destro di "Inizia" nel conto iniziale compare "Salta".
    const point = [box.x + box.width - 30, box.y + box.height / 2] as const;
    await page.touchscreen.tap(...point);
    const skip = page.getByRole('button', { name: 'Salta preparazione' });
    const target = (await skip.boundingBox())!;
    expect(point[0]).toBeGreaterThan(target.x);
    expect(point[0]).toBeLessThan(target.x + target.width);
    expect(point[1]).toBeGreaterThan(target.y);
    expect(point[1]).toBeLessThan(target.y + target.height);
    await page.clock.runFor(150);
    await page.touchscreen.tap(...point);
    await page.clock.runFor(100);
    await expect(ui(page, '.run-name')).toHaveText('Preparati');
    // Passata la protezione, il pulsante funziona.
    await page.clock.runFor(500);
    await page.touchscreen.tap(...point);
    await page.clock.runFor(100);
    await expect(ui(page, '.run-name')).not.toHaveText('Preparati');
  });
});

const FINISH = '10 ripetizioni, completa la serie';

/** Allenamento completo; le due serie di flessioni si chiudono con `complete`. */
async function workoutWith(page: Page, complete: () => Promise<void>) {
  const at = await startSession(page);
  // Le serie partono a 3 s e a 55 s: dopo 7 s restano 8 ripetizioni, dopo 9 s ne restano 7.
  for (const [ms, left] of [
    [10_000, '8'],
    [64_000, '7'],
  ] as const) {
    await at(ms);
    await expectScreen(page, left, 'Flessioni');
    await complete();
    await expectScreen(page, '5', 'Squat', 'Preparati: 20 secondi');
  }
  await at(89_100);
  await expect(page.locator('.summary-state')).toHaveText('Completato');
  await expect.poll(async () => (await readHistory(page))[0]?.completed).toBe(true);
  const [entry] = await readHistory(page);
  return {
    rows: await page.locator('.summary-time, .summary-counts').allTextContents(),
    entry: { ...entry, id: undefined },
  };
}

test('REQ-RUN-03 / REQ-HIST-01 / REQ-NFR-05: serie chiusa da tastiera e col tocco: stesso riepilogo', async ({
  browser,
}, info) => {
  test.slow();
  const results = [];
  for (const key of [null, 'Enter', 'Space']) {
    const context = await browser.newContext(info.project.use as BrowserContextOptions);
    const page = await context.newPage();
    results.push(
      await workoutWith(page, async () => {
        if (!key) return ui(page, '.run-meta').click();
        // Tab arriva al numero: è il primo comando della schermata.
        await page.keyboard.press('Tab');
        await expect(page.getByRole('button', { name: FINISH })).toBeFocused();
        await page.keyboard.press(key);
        // Nella transizione il comando non c'è e il fuoco non va su BODY.
        await expect(page.locator('main.run')).toBeFocused();
      }),
    );
    await context.close();
  }
  expect(results[0]!.entry).toMatchObject({ exercisesCompleted: 4, completed: true });
  expect(results[1]).toEqual(results[0]);
  expect(results[2]).toEqual(results[0]);
});

test('REQ-RUN-03 / REQ-RUN-08: il tasto tenuto premuto chiude una serie sola; a tempo nessun comando', async ({
  page,
}) => {
  const at = await startSession(page);
  await at(3100);
  const finish = page.getByRole('button', { name: FINISH });
  // Uno solo, anche se lo schermo è disegnato due volte; l'aspetto è quello del numero.
  await expect(page.getByRole('button', { name: /completa la serie/ })).toHaveCount(1);
  await expect(finish).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(finish).toHaveCSS('border-top-width', '0px');
  await page.keyboard.press('Tab');
  await expect(finish).toBeFocused();
  await expect(finish).toHaveCSS('outline-style', 'solid');
  await expect(page.locator('.l-full .run-count')).toHaveCSS('outline-style', 'solid');
  // Il secondo e il terzo `down` sono ripetizioni del tasto.
  for (let i = 0; i < 3; i++) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expectScreen(page, '5', 'Squat', 'Preparati: 20 secondi');
  await expect(page.locator('main.run')).toBeFocused();
  await expect(page.getByRole('button')).toHaveCount(2);
  await at(8200);
  await expectScreen(page, '20', 'Squat');
  await expect(page.getByRole('button')).toHaveCount(2);
});

test('REQ-RUN-03 / REQ-RUN-08: il tocco sul numero chiude la serie una volta', async ({ page }) => {
  const at = await startSession(page);
  await at(3100);
  await page.getByRole('button', { name: FINISH }).click();
  await expectScreen(page, '5', 'Squat', 'Preparati: 20 secondi');
});
