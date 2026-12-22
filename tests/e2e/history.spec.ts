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
  await page.clock.runFor(8000);
  await page.evaluate(() => history.back());
  await page.getByRole('button', { name: 'Termina allenamento' }).click();
  await page.getByRole('button', { name: 'Sì, termina' }).click();
  await page.getByRole('button', { name: 'Fine' }).click();

  await page.getByRole('button', { name: 'Storico' }).click();
  const entry = page.getByRole('listitem');
  await expect(entry).toHaveCount(1);
  await expect(entry).toContainText('Corpo intero rapido');
  await expect(entry).toContainText(/00:0[89]/);
  await expect(entry).toContainText('Oggi');
  await expect(entry).toContainText('Interrotto');
  const text = await entry.textContent();

  await page.reload();
  await page.getByRole('button', { name: 'Storico' }).click();
  await expect(entry).toHaveText(text!);
});
