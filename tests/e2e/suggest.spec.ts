/// <reference lib="dom" />
import { expect, test } from '@playwright/test';

/**
 * "Ho X minuti" sui 12 workout veri. Per ogni caso: nome, durata, giri adattati per blocco
 * (diversi o uguali agli originali, calcolati da `suggest`, D-026).
 */
const CASES = [
  ['Qualsiasi categoria', 10, 'Cardio base', '10:00', [4]],
  ['Qualsiasi categoria', 20, 'Core avanzato', '19:52', [4]],
  ['Qualsiasi categoria', 30, 'Core avanzato', '29:58', [6]],
  ['Full Body', 10, 'Corpo intero rapido', '08:40', [3]],
  ['Full Body', 20, 'Corpo intero rapido', '20:40', [7]],
  ['Full Body', 30, 'Corpo intero rapido', '29:40', [10]],
  ['Parte alta', 10, 'Braccia e spalle base', '09:56', [4]],
  ['Parte alta', 20, 'Braccia e spalle base', '20:12', [8]],
  ['Parte alta', 30, 'Braccia e spalle base', '30:28', [12]],
  ['Parte bassa', 10, 'Gambe base', '09:28', [3]],
  ['Parte bassa', 20, 'Gambe base', '19:16', [6]],
  ['Parte bassa', 30, 'Gambe base', '29:04', [9]],
  ['Core', 10, 'Core breve', '09:46', [3]],
  ['Core', 20, 'Core avanzato', '19:52', [4]],
  ['Core', 30, 'Core avanzato', '29:58', [6]],
  ['Cardio', 10, 'Cardio base', '10:00', [4]],
  ['Cardio', 20, 'Cardio base', '20:20', [8]],
  ['Cardio', 30, 'Cardio base', '30:40', [12]],
  ['Mobilità', 10, 'Risveglio mobilità', '09:15', [2]],
  ['Mobilità', 20, 'Allungamento completo', '20:50', [3]],
] as const;

const seconds = (clock: string) => {
  const [m, s] = clock.split(':').map(Number);
  return m! * 60 + s!;
};

for (const [category, minutes, name, duration, rounds] of CASES) {
  test(`REQ-SUG-01 / REQ-HOME-05: ${minutes} minuti, ${category}`, async ({ page }) => {
    await page.clock.install();
    await page.goto('./');
    const ask = page.getByRole('region', { name: 'Ho X minuti' });
    await ask.getByRole('button', { name: String(minutes), exact: true }).click();
    await ask.getByRole('combobox', { name: 'Categoria (facoltativa)' }).selectOption(category);
    await expect(ask.locator('.card-name')).toHaveText(name);
    await expect(ask.locator('.pick-time')).toHaveText(duration);
    expect(Math.abs(seconds(duration) - minutes * 60)).toBeLessThanOrEqual(120);

    await ask.getByRole('button', { name: 'Inizia' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expect(page.getByTestId('duration')).toHaveText(duration.replace(/^0/, ''));
    await expect(page.locator('.pre-sum span')).toContainText(`${rounds.join(' + ')} giri da`);

    await page.getByRole('button', { name: 'Inizia' }).click();
    await expect(page.locator('.run-countdown .l-empty .run-count')).toHaveText('10');
    await page.clock.runFor(11_000);
    await expect(page.locator('.l-empty .run-meta')).toContainText(`Giro 1 di ${rounds[0]}`);
  });
}

test('REQ-SUG-01 / D-064: Mobilità e 30 minuti, proposta più vicina con la durata reale', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('./');
  const ask = page.getByRole('region', { name: 'Ho X minuti' });
  await ask.getByRole('button', { name: '30', exact: true }).click();
  await ask.getByRole('combobox', { name: 'Categoria (facoltativa)' }).selectOption('Mobilità');
  await expect(ask.locator('.card-name')).toHaveText('Risveglio mobilità');
  // Nessun numero di giri rientra in ±2 min: la durata mostrata è quella reale.
  await expect(ask.locator('.pick-time')).toHaveText('27:55');
  // La proposta è un workout della categoria scelta.
  await page.getByRole('combobox', { name: 'Filtra per categoria' }).selectOption('Mobilità');
  await expect(page.locator('.card .card-name')).toContainText(['Risveglio mobilità']);

  await ask.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Risveglio mobilità');
  await expect(page.getByTestId('duration')).toHaveText('27:55');
  await expect(page.locator('.pre-sum span')).toContainText('6 giri da');

  await page.getByRole('button', { name: 'Inizia' }).click();
  await page.clock.runFor(11_000);
  await expect(page.locator('.l-empty .run-meta')).toContainText('Giro 1 di 6');
});

test('REQ-SUG-01: con più blocchi i giri adattati valgono per ogni blocco', async ({ page }) => {
  await page.goto('./');
  const ask = page.getByRole('region', { name: 'Ho X minuti' });
  await ask.getByRole('button', { name: '15', exact: true }).click();
  await ask.getByRole('combobox', { name: 'Categoria (facoltativa)' }).selectOption('Full Body');
  await expect(ask.locator('.card-name')).toHaveText('Corpo intero completo');
  // Il tocco sulla scheda della proposta apre la stessa schermata del pulsante Inizia.
  await ask.locator('.pick').click();
  await expect(page.locator('.pre-sum span')).toContainText('2 + 2 giri da');
});
