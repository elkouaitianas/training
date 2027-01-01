/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

/**
 * "Ho X minuti" sui 13 workout veri. Per ogni caso: nome, durata, giri adattati per blocco
 * (diversi o uguali agli originali, calcolati da `suggest`, D-026).
 */
const CASES = [
  ['Qualsiasi categoria', 10, 'Circuito classico', '09:57', [4]],
  ['Qualsiasi categoria', 20, 'Cardio a intervalli', '19:13', [4]],
  ['Qualsiasi categoria', 30, 'Mobilità e allungamento', '29:30', [4]],
  ['Full Body', 10, 'Circuito classico', '09:57', [4]],
  ['Full Body', 20, 'Circuito classico', '20:29', [8]],
  ['Full Body', 30, 'Corpo intero completo', '28:25', [5]],
  ['Parte alta', 10, 'Braccia e spalle', '09:00', [3]],
  ['Parte alta', 20, 'Braccia e spalle', '18:30', [6]],
  ['Parte alta', 30, 'Petto, spalle e schiena', '31:09', [7]],
  ['Parte bassa', 10, 'Gambe forti e stabili', '08:59', [2]],
  ['Parte bassa', 20, 'Gambe forti e stabili', '18:33', [4]],
  ['Parte bassa', 30, 'Gambe forti e stabili', '28:07', [6]],
  ['Core', 10, 'Core e controllo', '09:08', [2]],
  ['Core', 20, 'Core e controllo', '18:46', [4]],
  ['Core', 30, 'Core e controllo', '28:24', [6]],
  ['Cardio', 10, 'Cardio a intervalli', '09:19', [2]],
  ['Cardio', 20, 'Cardio a intervalli', '19:13', [4]],
  ['Cardio', 30, 'Cardio a intervalli', '29:07', [6]],
  ['Mobilità', 10, 'Risveglio in movimento', '08:55', [2]],
  ['Mobilità', 30, 'Mobilità e allungamento', '29:30', [4]],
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

test('REQ-SUG-01 / D-064: Mobilità e 20 minuti, proposta più vicina con la durata reale', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('./');
  await ask(page, 20, 'Mobilità');
  await expect(proposed(page)).toHaveText('Mobilità e allungamento');
  // Nessun numero di giri rientra in ±2 min: la durata mostrata è quella reale.
  await expect(shown(page)).toHaveText('22:05');
  // La proposta è un workout della categoria scelta.
  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await page.getByRole('button', { name: 'Mobilità', exact: true }).click();
  await expect(page.locator('.all-row b')).toContainText(['Mobilità e allungamento']);
  await page.getByRole('button', { name: 'Chiudi' }).click();

  await page.getByRole('button', { name: 'Vedi esercizi' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mobilità e allungamento');
  await expect(page.getByTestId('duration')).toHaveText('22:05');
  await expect(page.locator('.pre-sum span')).toContainText('3 giri da');

  await start(page).click();
  await page.clock.runFor(11_000);
  await expect(page.locator('.l-empty .run-meta')).toContainText('Giro 1 di 3');
});

/** Parte un allenamento dalla Home, lo termina dopo `seconds` secondi e torna alla Home. */
async function doAndStop(page: Page, seconds: number) {
  await start(page).click();
  await page.clock.runFor(seconds * 1000);
  // Indietro mette in pausa: il pulsante "Pausa" si muove con l'orologio finto.
  await page.evaluate(() => history.back());
  await page.getByRole('button', { name: 'Termina allenamento' }).click();
  await page.getByRole('button', { name: 'Sì, termina' }).click();
  await page.getByRole('button', { name: 'Fine' }).click();
}

test('REQ-SUG-01 / REQ-HIST-01: la Home propone un altro allenamento, anche dopo la riapertura', async ({
  page,
}) => {
  test.slow();
  // Senza animazioni l'orologio finto avanza molto più in fretta.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('./');
  await expect(proposed(page)).toHaveText('Cardio a intervalli');
  await doAndStop(page, 70);
  await expect(proposed(page)).toHaveText('Core e controllo');
  await page.reload();
  await expect(proposed(page)).toHaveText('Core e controllo');
  await doAndStop(page, 70);
  await expect(proposed(page)).toHaveText('Gambe forti e stabili');
});

test('REQ-SUG-01: alla riapertura la Home non mostra prima un’altra proposta', async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.goto('./');
  await doAndStop(page, 70);
  await expect(proposed(page)).toHaveText('Core e controllo');
  // Registra ogni nome comparso, dal primo disegno.
  await page.addInitScript(() => {
    const seen = new Set<string>();
    (window as unknown as { seen: Set<string> }).seen = seen;
    new MutationObserver(() => {
      for (const title of document.querySelectorAll('.home-proposal h2')) {
        seen.add(title.textContent!);
      }
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  await page.reload();
  await expect(proposed(page)).toHaveText('Core e controllo');
  expect(await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen])).toEqual(
    ['Core e controllo'],
  );
});
