/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

/* Pagina di prova `session`: 3 s di avvio, poi flessioni (10 rip., 24 s) e squat (20 s) per 2 giri,
 * transizione 5 s, riposo tra i giri 20 s (15 s di riposo e 5 s di transizione). */

const readHistory = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const open = indexedDB.open('home-workout-prova');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction('history').objectStore('history').getAll();
          all.onerror = () => reject(all.error);
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result as Record<string, unknown>[]);
          };
        };
      }),
  );

async function startSession(page: Page) {
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./?fixture=session');
  await page.clock.pauseAt(new Date('2026-03-01T09:00:10Z'));
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(count(page)).toHaveText('3');
}

const run = (page: Page, ms: number) => page.clock.runFor(ms);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
// Strato sotto: ogni testo della schermata esiste anche nello strato sopra.
const count = (page: Page) => page.locator('.l-empty .run-count');
const name = (page: Page) => page.locator('.l-empty .run-name');
const pauseMeta = (page: Page) => page.locator('.pause-meta');

/** Arriva allo squat del primo giro e fa passare 8,05 s (tempo attivo totale: 17 s). */
async function toSquat(page: Page) {
  await startSession(page);
  await run(page, 4000);
  await count(page).click();
  await run(page, 5100);
  await expect(name(page)).toHaveText('Squat');
  await expect(count(page)).toHaveText('20');
  await run(page, 7950); // squat a 8,05 s: restano 11 950 ms
  await expect(count(page)).toHaveText('12');
}

/** Parte vuota in percentuale: nell'esercizio è la frazione di tempo trascorso. */
const elapsedPercent = (page: Page) =>
  page.locator('.l-full').evaluate((el: HTMLElement) => {
    return parseFloat(el.style.clipPath.slice('inset('.length));
  });

async function setVisibility(page: Page, state: 'hidden' | 'visible') {
  await page.evaluate((value) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);
}

test('REQ-RUN-09 / REQ-RUN-10: pausa e ripresa mantengono il tempo', async ({ page }) => {
  await toSquat(page);
  await button(page, 'Pausa').click();
  await expect(page.locator('h1')).toHaveText('In pausa');
  await expect(pauseMeta(page)).toHaveText('Squat, giro 1 di 2Tempo trascorso 00:17');
  await run(page, 60_000);
  await expect(pauseMeta(page)).toHaveText('Squat, giro 1 di 2Tempo trascorso 00:17');
  await button(page, 'Riprendi').click();
  await expect(count(page)).toHaveText('12');
  await expect(page.locator('.l-empty .run-meta')).toHaveText('Giro 1 di 200:17');
  expect(await elapsedPercent(page)).toBeCloseTo(40, 0);
  // Restano 11 950 ms: la pausa non conta.
  await run(page, 11_850);
  await expect(count(page)).toHaveText('1');
  await expect(name(page)).toHaveText('Squat');
  await run(page, 200);
  await expect(name(page)).toHaveText('Riposo');
});

test('REQ-RUN-09: "Ricomincia esercizio" riparte dall’inizio del segmento', async ({ page }) => {
  await toSquat(page);
  await button(page, 'Pausa').click();
  await button(page, 'Ricomincia esercizio').click();
  // Resta in pausa; il tempo già fatto resta nel totale.
  await expect(pauseMeta(page)).toHaveText('Squat, giro 1 di 2Tempo trascorso 00:17');
  await run(page, 5000);
  await button(page, 'Riprendi').click();
  await expect(count(page)).toHaveText('20');
  expect(await elapsedPercent(page)).toBeCloseTo(0, 0);
  await run(page, 19_900);
  await expect(name(page)).toHaveText('Squat');
  await run(page, 200);
  await expect(name(page)).toHaveText('Riposo');
  // Nel riposo il giro indicato è quello dell'esercizio successivo.
  await expect(page.locator('.l-empty .run-meta')).toHaveText('Giro 2 di 200:37');
});

test('REQ-RUN-09 / REQ-RUN-15 / REQ-HIST-01: un esercizio saltato non conta (D-061)', async ({
  page,
}) => {
  await startSession(page);
  await run(page, 3100);
  await button(page, 'Salta esercizio').click();
  await expect(name(page)).toHaveText('Squat');
  await expect(page.locator('.l-empty .run-sub')).toHaveText('Preparati');
  await run(page, 5100);
  await run(page, 20_000); // squat 1 fatto
  await expect(name(page)).toHaveText('Riposo');
  await button(page, 'Salta riposo').click();
  await expect(page.locator('.l-empty .run-sub')).toHaveText('Preparati');
  await run(page, 5100);
  await expect(count(page)).toHaveText('10');
  // Salta dalla pausa: si passa al segmento successivo e si resta in pausa.
  await button(page, 'Pausa').click();
  await button(page, 'Salta esercizio').click();
  await expect(pauseMeta(page)).toContainText('Prossimo: Squat, giro 2 di 2');
  await button(page, 'Riprendi').click();
  await run(page, 5100);
  await run(page, 20_000); // squat 2 fatto

  await expect(page.locator('h1')).toHaveText('Allenamento completato');
  await expect(page.locator('.summary-row').nth(1)).toHaveText('Esercizi completati2');
  await expect(page.locator('.summary-row').nth(2)).toHaveText('Giri completati2');
  await expect.poll(async () => (await readHistory(page))[0]?.completed).toBe(true);
  expect(await readHistory(page)).toMatchObject([
    { exercisesCompleted: 2, roundsCompleted: 2, completed: true },
  ]);
});

test('REQ-RUN-09 / REQ-HIST-01: "Termina" chiede conferma; "Annulla" non cambia nulla', async ({
  page,
}) => {
  await toSquat(page);
  await button(page, 'Pausa').click();
  // La pausa salva la voce (REQ-HIST-01).
  await expect.poll(async () => (await readHistory(page))[0]?.exercisesCompleted).toBe(1);
  const paused = await readHistory(page);
  expect(paused).toMatchObject([{ completed: false, exercisesCompleted: 1 }]);
  expect(paused[0]!.durationMs).toBeCloseTo(17_050, -1);
  await button(page, 'Termina allenamento').click();
  await expect(page.getByRole('alertdialog')).toContainText('Terminare l’allenamento?');
  await button(page, 'Annulla').click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(pauseMeta(page)).toHaveText('Squat, giro 1 di 2Tempo trascorso 00:17');
  expect(await readHistory(page)).toEqual(paused);
  await button(page, 'Riprendi').click();
  await expect(count(page)).toHaveText('12');

  await button(page, 'Pausa').click();
  await button(page, 'Termina allenamento').click();
  await button(page, 'Sì, termina').click();
  await expect(page.locator('h1')).toHaveText('Allenamento interrotto');
  await expect(page.locator('.summary-row')).toHaveText([
    'Durata00:17',
    'Esercizi completati1',
    'Giri completati0',
  ]);
  await expect.poll(async () => (await readHistory(page))[0]?.exercisesCompleted).toBe(1);
  const history = await readHistory(page);
  expect(history).toMatchObject([{ completed: false, roundsCompleted: 0 }]);
  expect(history[0]!.durationMs).toBeCloseTo(17_050, -1);
});

test('REQ-RUN-14 / REQ-RUN-10: pagina nascosta, pausa automatica con lo stesso residuo (D-023)', async ({
  page,
}) => {
  await toSquat(page);
  // Residuo all'uscita: 11 950 ms.
  await setVisibility(page, 'hidden');
  await expect(page.locator('h1')).toHaveText('In pausa');
  await run(page, 120_000);
  await setVisibility(page, 'visible');
  // Al ritorno resta in pausa: la ripresa è solo manuale.
  await expect(pauseMeta(page)).toHaveText('Squat, giro 1 di 2Tempo trascorso 00:17');
  await button(page, 'Riprendi').click();
  await expect(count(page)).toHaveText('12');
  expect(Math.abs((await elapsedPercent(page)) - 40.25)).toBeLessThanOrEqual(0.5); // ± 100 ms su 20 s
  await run(page, 11_850); // 100 ms prima della fine
  await expect(name(page)).toHaveText('Squat');
  await run(page, 200); // 100 ms dopo la fine
  await expect(name(page)).toHaveText('Riposo');
});

test('REQ-RUN-14: pausa automatica anche in avvio, transizione e riposo', async ({ page }) => {
  await startSession(page);
  const phases = [
    { wait: 1000, meta: 'Prossimo: Flessioni, giro 1 di 2', skip: undefined },
    { wait: 3000, meta: 'Prossimo: Squat, giro 1 di 2', skip: 'tocco' },
    { wait: 27_000, meta: 'Prossimo: Flessioni, giro 2 di 2', skip: undefined },
  ] as const;
  for (const phase of phases) {
    await run(page, phase.wait);
    if (phase.skip) await count(page).click();
    await setVisibility(page, 'hidden');
    await expect(pauseMeta(page)).toContainText(phase.meta);
    await setVisibility(page, 'visible');
    await expect(page.locator('h1')).toHaveText('In pausa');
    await button(page, 'Riprendi').click();
  }
  await expect(name(page)).toHaveText('Riposo');
});

test('REQ-RUN-09 / REQ-NFR-05: da tastiera, dopo "Annulla" il fuoco torna su "Termina allenamento"', async ({
  page,
}) => {
  await startSession(page);
  await run(page, 3100);
  await button(page, 'Pausa').press('Enter');
  const end = button(page, 'Termina allenamento');
  await end.press('Enter');
  await expect(button(page, 'Annulla')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(end).toBeFocused();
  await expect(end).toHaveCSS('outline-style', 'solid');
  // Il Tab successivo non ricomincia da "Riprendi".
  await page.keyboard.press('Shift+Tab');
  await expect(button(page, 'Salta esercizio')).toBeFocused();
});
