import { expect, test } from '@playwright/test';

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
