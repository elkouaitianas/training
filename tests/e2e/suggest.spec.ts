/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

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

/** Sceglie minuti (con − e +, da 20) e categoria (dal pannello). */
async function ask(page: Page, minutes: number, category: string) {
  const step = minutes < 20 ? '5 minuti in meno' : '5 minuti in più';
  for (let i = 0; i < Math.abs(minutes - 20) / 5; i++) {
    await page.getByRole('button', { name: step }).click();
  }
  await expect(page.locator('.l-empty .home-minutes')).toHaveText(String(minutes));
  if (category === 'Qualsiasi categoria') return;
  await page.getByRole('button', { name: /cambia categoria/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: category }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  // Per 500 ms la Home ignora i tocchi.
  await page.waitForTimeout(600);
}

const proposed = (page: Page) => page.getByRole('heading', { level: 2 });
const shown = (page: Page) => page.locator('.l-empty .home-proposal > p');
const start = (page: Page) => page.getByRole('button', { name: 'Inizia' });

for (const [category, minutes, name, duration, rounds] of CASES) {
  test(`REQ-SUG-01 / REQ-HOME-05: ${minutes} minuti, ${category}`, async ({ page }) => {
    await page.clock.install();
    await page.goto('./');
    await ask(page, minutes, category);
    await expect(proposed(page)).toHaveText(name);
    await expect(shown(page)).toHaveText(duration);
    expect(Math.abs(seconds(duration) - minutes * 60)).toBeLessThanOrEqual(120);

    await page.getByRole('button', { name: 'Vedi esercizi' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expect(page.getByTestId('duration')).toHaveText(duration.replace(/^0/, ''));
    await expect(page.locator('.pre-sum span')).toContainText(`${rounds.join(' + ')} giri da`);
    await page.getByRole('button', { name: 'Indietro' }).click();

    // Inizia dalla Home parte subito con la proposta adattata.
    await start(page).click();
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
  await ask(page, 30, 'Mobilità');
  await expect(proposed(page)).toHaveText('Risveglio mobilità');
  // Nessun numero di giri rientra in ±2 min: la durata mostrata è quella reale.
  await expect(shown(page)).toHaveText('27:55');
  // La proposta è un workout della categoria scelta.
  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await page.getByRole('button', { name: 'Mobilità', exact: true }).click();
  await expect(page.locator('.all-row b')).toContainText(['Risveglio mobilità']);
  await page.getByRole('button', { name: 'Chiudi' }).click();

  await page.getByRole('button', { name: 'Vedi esercizi' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Risveglio mobilità');
  await expect(page.getByTestId('duration')).toHaveText('27:55');
  await expect(page.locator('.pre-sum span')).toContainText('6 giri da');

  await start(page).click();
  await page.clock.runFor(11_000);
  await expect(page.locator('.l-empty .run-meta')).toContainText('Giro 1 di 6');
});

test('REQ-SUG-01: con più blocchi i giri adattati valgono per ogni blocco', async ({ page }) => {
  await page.goto('./');
  await ask(page, 15, 'Full Body');
  await expect(proposed(page)).toHaveText('Corpo intero completo');
  await page.getByRole('button', { name: 'Vedi esercizi' }).click();
  await expect(page.locator('.pre-sum span')).toContainText('2 + 2 giri da');
});
