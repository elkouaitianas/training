import { expect, test, type Page } from '@playwright/test';

test('REQ-HIST-01: un allenamento terminato è nello storico, anche dopo il ricaricamento', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./');
  await page.getByRole('button', { name: 'Storico' }).click();
  await expect(page.getByText(/Nessun allenamento nello storico/)).toBeVisible();
  await page.getByRole('button', { name: 'Indietro' }).click();

  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await page.locator('.all-row', { hasText: 'Corpo intero rapido' }).click();
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('main.run')).toBeVisible();
  await page.clock.runFor(61_000);
  await page.evaluate(() => history.back());
  await page.getByRole('button', { name: 'Termina allenamento' }).click();
  await page.getByRole('button', { name: 'Sì, termina' }).click();
  await page.getByRole('button', { name: 'Fine' }).click();

  await page.getByRole('button', { name: 'Storico' }).click();
  const entry = page.getByRole('listitem');
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText('Corpo intero rapido');
  await expect(entry).toContainText(/01:0[01]/);
  await expect(entry).toContainText('Oggi');
  await expect(entry).toContainText('Interrotto');
  const text = await entry.textContent();

  await page.reload();
  await page.getByRole('button', { name: 'Storico' }).click();
  await expect(entry).toHaveText(text!);
});

test('REQ-HIST-01: ricaricata a metà allenamento, la voce ha la durata reale ed è interrotta', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./');
  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await page.locator('.all-row', { hasText: 'Corpo intero rapido' }).click();
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('main.run')).toBeVisible();
  await page.clock.runFor(83_000);
  await page.reload();

  await page.getByRole('button', { name: 'Storico' }).click();
  const entry = page.getByRole('listitem');
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText('Interrotto');
  // 83 s di allenamento, scarto massimo 5 s.
  await expect(entry.locator('.history-time')).toHaveText(/^01:(1[89]|2[0-3])$/);
});

test('REQ-HIST-01: un avvio più breve di un minuto, senza esercizi, non lascia traccia', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./');
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('main.run')).toBeVisible();
  await page.clock.runFor(15_000);
  await page.evaluate(() => history.back());
  await page.getByRole('button', { name: 'Termina allenamento' }).click();
  await page.getByRole('button', { name: 'Sì, termina' }).click();
  await expect(page.locator('.summary-state')).toHaveText('Interrotto');
  await expect(page.locator('.summary-week')).toBeHidden();
  await page.getByRole('button', { name: 'Fine' }).click();
  // Anche chiudendo a metà un secondo avvio.
  await page.getByRole('button', { name: 'Inizia' }).click();
  await page.clock.runFor(15_000);
  await page.reload();
  await page.getByRole('button', { name: 'Storico' }).click();
  await expect(page.getByText(/Nessun allenamento nello storico/)).toBeVisible();
});

test('REQ-HIST-01 / REQ-UI-02 / REQ-NFR-05: 200 voci lunghe, senza tagli, Indietro resta', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./');
  await page.getByRole('button', { name: 'Storico' }).click();
  await expect(page.getByText(/Nessun allenamento nello storico/)).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('home-workout');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const transaction = request.result.transaction('history', 'readwrite');
          for (let i = 0; i < 200; i++) {
            transaction.objectStore('history').add({
              workoutId: 'sparito',
              workoutName: 'Allenamento con un nome molto lungo per la riga',
              startedAt: Date.UTC(2025, 0, 1) + i * 86_400_000,
              durationMs: 7_500_000,
              completed: false,
              roundsCompleted: 1,
              exercisesCompleted: 1,
            });
          }
          transaction.oncomplete = () => {
            request.result.close();
            resolve();
          };
        };
      }),
  );
  await page.reload();
  await page.getByRole('button', { name: 'Storico' }).click();
  const rows = page.getByRole('listitem');
  await expect(rows).toHaveCount(200);
  await expect(rows.first()).toContainText('125:00');
  const cut = await page.evaluate(() =>
    [...document.querySelectorAll('main, main li, main li *')].filter(
      (el) => el.scrollWidth > el.clientWidth,
    ),
  );
  expect(cut).toHaveLength(0);
  await rows.last().scrollIntoViewIfNeeded();
  const back = page.getByRole('button', { name: 'Indietro' });
  await expect(back).toBeInViewport();
  const box = (await back.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
});

/** Scrive voci nello storico e riapre la pagina sullo Storico. Ogni voce: giorni fa, finita. */
async function openWith(page: Page, entries: [number, boolean][]) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Storico' }).click();
  await expect(page.getByText(/Nessun allenamento nello storico/)).toBeVisible();
  await page.evaluate(
    (list) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('home-workout');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const transaction = request.result.transaction('history', 'readwrite');
          const now = new Date();
          for (const [ago, completed] of list) {
            transaction.objectStore('history').add({
              workoutId: 'sparito',
              workoutName: 'Corpo intero completo',
              startedAt: new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate() - ago,
                7,
                40,
              ).getTime(),
              durationMs: 842_000,
              completed,
              roundsCompleted: 1,
              exercisesCompleted: 1,
            });
          }
          transaction.oncomplete = () => {
            request.result.close();
            resolve();
          };
        };
      }),
    entries,
  );
  await page.reload();
  await page.getByRole('button', { name: 'Storico' }).click();
  await expect(page.locator('.history-week')).toBeVisible();
}

// Giovedì 31 dicembre 2026: il mese ha cinque righe, la settimana è iniziata lunedì 28.
const THURSDAY = new Date('2026-12-31T12:00:00');

test('REQ-HIST-02: a 360x640 i pulsanti sono grandi, i segni si distinguono, Indietro torna alla Home', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.clock.setFixedTime(THURSDAY);
  await openWith(page, [
    [0, true],
    [1, false],
    [20, true],
    [40, true],
  ]);
  await expect(page.locator('.history-week')).toContainText('2 allenamenti');
  await expect(page.locator('.history-week')).toContainText('28 minuti');

  for (const day of await page.locator('button.history-day').all()) {
    const box = (await day.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(48);
    expect(box.height).toBeGreaterThanOrEqual(48);
  }
  for (const name of ['Mese prima', 'Mese dopo']) {
    const box = (await page.getByRole('button', { name }).boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
  }
  const style = (name: RegExp) =>
    page.getByRole('button', { name }).evaluate((el) => {
      const mark = getComputedStyle(el, '::before');
      return [mark.backgroundColor, mark.borderTopWidth];
    });
  const full = await style(/^Oggi/);
  const ring = await style(/^Mercoledì 30/);
  expect(full[0]).not.toBe('rgba(0, 0, 0, 0)');
  expect(full[1]).toBe('0px');
  expect(ring).toEqual(['rgba(0, 0, 0, 0)', '3px']);

  const day = page.getByRole('button', { name: /^Venerdì 11/ });
  await day.click();
  await expect(day).toHaveAttribute('aria-pressed', 'true');
  await expect(day).toBeFocused();
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('listitem')).toBeInViewport({ ratio: 1 });
  const all = page.getByRole('button', { name: 'Mostra tutti' });
  const box = (await all.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
  await all.press('Enter');
  await expect(day).toBeFocused();
  await expect(page.getByRole('listitem')).toHaveCount(4);

  const overflow = await page.locator('main').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBe(0);

  await day.click();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Inizia' })).toBeVisible();
});

for (const scheme of ['light', 'dark'] as const) {
  test(`REQ-HIST-02 / REQ-UI-01: riquadro e giorni nel tema ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.clock.setFixedTime(THURSDAY);
    await openWith(page, [[0, true]]);
    await expect(page.locator('.history-week')).toHaveCSS('background-color', 'rgb(29, 63, 191)');
    const mark = await page
      .getByRole('button', { name: /^Oggi/ })
      .evaluate((el) => [
        getComputedStyle(el, '::before').backgroundColor,
        getComputedStyle(el).color,
      ]);
    expect(mark).toEqual(
      scheme === 'light'
        ? ['rgb(29, 63, 191)', 'rgb(255, 255, 255)']
        : ['rgb(164, 185, 255)', 'rgb(13, 27, 76)'],
    );
  });
}

test('REQ-HIST-02: con 1000 voci lo Storico si apre subito', async ({ page }) => {
  await page.clock.setFixedTime(THURSDAY);
  await openWith(
    page,
    Array.from({ length: 1000 }, (_, i) => [i, true]),
  );
  await page.getByRole('button', { name: 'Indietro' }).click();
  const ms = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const start = performance.now();
        new MutationObserver((_, observer) => {
          if (document.querySelectorAll('main.history li').length < 1000) return;
          observer.disconnect();
          // Dopo il prossimo disegno.
          requestAnimationFrame(() => setTimeout(() => resolve(performance.now() - start)));
        }).observe(document.body, { childList: true, subtree: true });
        document.querySelector<HTMLElement>('[aria-label="Storico"]')!.click();
      }),
  );
  console.log(`Storico con 1000 voci: ${Math.round(ms)} ms`);
  // Largo per le macchine di CI: in locale sta ben sotto.
  expect(ms).toBeLessThan(2_000);
});
