/// <reference lib="dom" />
import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/** Livello e varianti nelle schermate (T-913). */

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true });
const minutes = (page: Page) => page.locator('.l-empty .home-minutes');
const proposalTime = (page: Page) => page.locator('.l-empty .home-proposal > p');
const panel = (page: Page) => page.getByRole('dialog', { name: 'Livello generale' });
const duration = (page: Page) => page.getByTestId('duration');
const head = (page: Page, name: string) => page.locator('.pre-head', { hasText: name }).first();

async function home(page: Page) {
  await page.goto('./');
  await page.locator('.l-empty .home-start').waitFor();
}

async function pick(page: Page, level: string) {
  await button(page, /^Livello:/).click();
  await panel(page).getByRole('button', { name: level }).click();
  await expect(panel(page)).toBeHidden();
  // Per 500 ms i tocchi sulla pagina non valgono.
  await page.waitForTimeout(550);
}

async function open(page: Page, workout: string) {
  await button(page, 'Tutti gli allenamenti').click();
  await page.locator('.all-row', { hasText: workout }).click();
  await expect(duration(page)).toBeVisible();
}

const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<Record<string, unknown>>((resolve, reject) => {
        const request = indexedDB.open('home-workout');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const all = request.result.transaction('settings').objectStore('settings').getAll();
          all.onsuccess = () => {
            request.result.close();
            const rows = all.result as { key: string; value: unknown }[];
            resolve(Object.fromEntries(rows.map((row) => [row.key, row.value])));
          };
        };
      }),
  );

test('REQ-LEV-01: livello dalla Home, coerente in elenco e dettagli, dopo il ricaricamento', async ({
  page,
}) => {
  await home(page);
  await open(page, 'Corpo intero rapido');
  await expect(duration(page)).toHaveText('10:40');
  await page.goBack();
  await page.goBack();
  await pick(page, 'Intermedio');
  await expect(button(page, 'Livello: Intermedio')).toBeFocused();
  await open(page, 'Corpo intero rapido');
  await expect(duration(page)).toHaveText('11:48');
  await expect(button(page, 'Livello: Intermedio')).toBeVisible();
  await page.reload();
  await expect(button(page, 'Livello: Intermedio')).toBeVisible();
});

test('REQ-LEV-01: livello dai dettagli e dalle impostazioni', async ({ page }) => {
  await home(page);
  await open(page, 'Corpo intero rapido');
  await pick(page, 'Avanzato');
  await expect(duration(page)).toHaveText('12:48');
  await expect(head(page, 'Squat del gambero')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.all-row', { hasText: 'Corpo intero rapido' })).toContainText(
    '13 minuti',
  );
  await page.goBack();
  await expect(button(page, 'Livello: Avanzato')).toBeVisible();

  await button(page, 'Impostazioni').click();
  const group = page.getByRole('group', { name: 'Livello' });
  await expect(group.getByRole('button', { name: 'Avanzato' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await group.getByRole('button', { name: 'Intermedio' }).click();
  await page.goBack();
  await expect(button(page, 'Livello: Intermedio')).toBeVisible();
  await page.reload();
  await expect(button(page, 'Livello: Intermedio')).toBeVisible();
});

test('REQ-LEV-02: variante in un altro allenamento, sessione, annullamento', async ({ page }) => {
  await home(page);
  await open(page, 'Corpo intero rapido');
  await head(page, 'Squat').click();
  await button(page, 'Più difficile Squat del gambero').click();
  await expect(head(page, 'Squat del gambero')).toHaveAttribute('aria-expanded', 'true');
  await expect(head(page, 'Squat del gambero')).toContainText('Scelta personale');
  await expect(button(page, 'Più difficile Squat con salto')).toBeFocused();
  await expect.poll(() => stored(page)).toMatchObject({ chosen: ['squat-del-gambero'] });
  await page.reload();
  await page.locator('.l-empty .home-start').waitFor();

  await open(page, 'Gambe e glutei');
  await expect(head(page, 'Squat del gambero')).toContainText('Scelta personale');
  await button(page, 'Inizia').click();
  await expect(page.locator('main.run')).toContainText('Squat del gambero');

  await home(page);
  await button(page, 'Impostazioni').click();
  await button(page, 'Annulla Squat del gambero').click();
  await expect(page.getByText('Scelte personali')).toHaveCount(0);
  await expect(button(page, 'Principiante')).toBeFocused();
  await expect.poll(() => stored(page)).toMatchObject({ chosen: [] });
  await page.goBack();
  await open(page, 'Gambe e glutei');
  await expect(page.locator('.pre-list')).not.toContainText('Squat del gambero');
});

test('REQ-LEV-02 / D-077: la variante ha le sue ripetizioni; il ritorno le ripristina', async ({
  page,
}) => {
  await home(page);
  await open(page, 'Corpo intero rapido');
  const row = page.locator('.pre-head').first();
  await row.click();
  const before = (await row.textContent())!;
  expect(before).toContain('10 volte');
  await button(page, 'Più difficile Squat del gambero').click();
  await expect(row).toContainText('Squat del gambero 6 volte');
  await button(page, 'Più facile Squat').click();
  await expect(row).toContainText('Squat 10 volte');
});

test('D-076 / REQ-PRE-03: avviso solo se una quantità era cambiata', async ({ page }) => {
  await home(page);
  await open(page, 'Corpo intero rapido');
  const notice = page.locator('.pre-notice');
  await page.locator('.pre-rounds').click();
  await button(page, 'Giri: più').click();
  await pick(page, 'Intermedio');
  await expect(notice).toBeEmpty();
  await head(page, 'Squat').click();
  await button(page, 'Volte: più').click();
  await pick(page, 'Intermedio');
  await expect(notice).toBeEmpty();
  await pick(page, 'Avanzato');
  await expect(notice).toHaveText('Quantità riportate ai valori del livello Avanzato.');
  await expect(notice).toHaveAttribute('role', 'status');
  await expect(page.locator('.pre-rounds')).toContainText('5 giri');
});

test('REQ-LEV-01 / REQ-HOME-06: Indietro, Esc e sfondo chiudono il pannello', async ({ page }) => {
  await home(page);
  for (const where of ['home', 'prestart'] as const) {
    if (where === 'prestart') await button(page, 'Vedi esercizi').click();
    for (const close of ['Indietro', 'Escape', 'sfondo']) {
      await button(page, 'Livello: Principiante').click();
      await expect(panel(page)).toBeVisible();
      if (close === 'Indietro') await page.goBack();
      if (close === 'Escape') await page.keyboard.press('Escape');
      if (close === 'sfondo') await page.mouse.click(5, 5);
      await expect(panel(page)).toBeHidden();
      await expect(button(page, 'Livello: Principiante')).toBeFocused();
      await expect
        .poll(() => page.evaluate(() => history.state as unknown))
        .not.toHaveProperty('sheet');
      await expect(
        page.locator(where === 'home' ? 'main.level-home' : 'main.prestart'),
      ).toBeVisible();
      await page.waitForTimeout(550);
    }
  }
});

test('REQ-LEV-01 / REQ-PRE-04: il doppio tocco sul pannello non avvia', async ({ page }) => {
  await home(page);
  for (const start of ['home', 'prestart'] as const) {
    if (start === 'prestart') await button(page, 'Vedi esercizi').click();
    const target = (await button(page, 'Inizia').boundingBox())!;
    await button(page, /^Livello:/).click();
    // La scelta sta sopra "Inizia": il secondo tocco cade sul pulsante di avvio.
    const chips = panel(page).locator('.level-chip');
    const chip = (await chips.nth(start === 'home' ? 1 : 2).boundingBox())!;
    const x = chip.x + chip.width / 2;
    await page.mouse.click(x, chip.y + chip.height / 2);
    await page.mouse.click(x, target.y + target.height / 2);
    await expect(panel(page)).toBeHidden();
    await expect(page.locator('main.run')).toHaveCount(0);
    await page.waitForTimeout(550);
  }
});

test('REQ-DATA-02 / REQ-LEV-02: importa un backup con livello e scelte', async ({ page }) => {
  await home(page);
  await button(page, 'Impostazioni').click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Esporta backup').click(),
  ]);
  const { readFile } = await import('node:fs/promises');
  const backup = JSON.parse(await readFile(await download.path(), 'utf8')) as {
    settings: Record<string, unknown>;
  };
  Object.assign(backup.settings, {
    level: 'avanzato',
    chosen: ['squat', 'esercizio-di-domani'],
  });
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    button(page, 'Importa backup').click(),
  ]);
  await chooser.setFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  });
  await button(page, 'Sì, importa').click();
  await expect(page.getByText('Backup importato.')).toBeVisible();
  await expect(button(page, 'Annulla Squat')).toBeVisible();
  await expect(page.locator('.set-choice')).toHaveCount(1);
  await page.goBack();
  await expect(button(page, 'Livello: Avanzato')).toBeVisible();
  await open(page, 'Corpo intero rapido');
  await expect(head(page, 'Squat')).toContainText('Scelta personale');
  await page.goBack();
  await page.goBack();
  await button(page, 'Impostazioni').click();
  await button(page, 'Annulla tutte').click();
  await expect
    .poll(() => stored(page))
    .toMatchObject({ level: 'avanzato', chosen: ['esercizio-di-domani'] });
});

for (const level of ['Principiante', 'Intermedio', 'Avanzato']) {
  test(`REQ-SUG-01: "Ho X minuti" a ${level}, anche con una scelta: stessa durata`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await home(page);
    if (level !== 'Principiante') await pick(page, level);
    for (const chosen of [false, true]) {
      if (chosen) {
        await open(page, 'Corpo intero rapido');
        await page.locator('.pre-head').first().click();
        await page.locator('.pre-variants button').first().click();
        await expect(page.locator('.pre-head').first()).toContainText('Scelta personale');
        await home(page);
      }
      // 20 minuti, poi 30.
      for (const want of ['20', '30']) {
        while ((await minutes(page).textContent()) !== want)
          await button(page, '5 minuti in più').click();
        const time = (await proposalTime(page).textContent())!;
        await button(page, 'Vedi esercizi').click();
        const [m, s] = time.split(':').map(Number);
        await expect(duration(page)).toHaveText(`${m}:${String(s).padStart(2, '0')}`);
        await page.goBack();
        await expect(minutes(page)).toHaveText(want);
      }
    }
  });
}

/** Testo leggibile: rapporto tra colore del testo e il primo sfondo opaco sotto. */
function lowContrast(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((elements) => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const paint = (colors: string[]) => {
      ctx.clearRect(0, 0, 1, 1);
      for (const color of colors) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
      }
      const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    return elements.flatMap((el) => {
      const backgrounds: string[] = [];
      for (let node: Element | null = el; node; node = node.parentElement)
        backgrounds.unshift(getComputedStyle(node).backgroundColor);
      const back = paint(backgrounds);
      const front = paint([...backgrounds, getComputedStyle(el).color]);
      const ratio = (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05);
      return ratio >= 4.5 ? [] : [`${el.textContent}: ${ratio.toFixed(2)}`];
    });
  });
}

/** Comandi interi, dentro la larghezza e di almeno 48 px; nessuno scorrimento orizzontale. */
function problems(page: Page, selector: string) {
  return page.locator(selector).evaluateAll((elements) =>
    elements.flatMap((el) => {
      const r = el.getBoundingClientRect();
      const found: string[] = [];
      if (r.left < 0 || r.right > innerWidth) found.push(`${el.textContent}: fuori`);
      if (el.scrollWidth > el.clientWidth + 1) found.push(`${el.textContent}: tagliato`);
      if (r.width < 48 || r.height < 48) found.push(`${el.textContent}: piccolo`);
      return found;
    }),
  );
}

const SHOTS = process.env['SHOTS'];

for (const [width, height] of [
  [320, 568],
  [360, 560],
  [390, 780],
  [640, 300],
  [1920, 1080],
] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    const id = `${colorScheme}-${width}x${height}`;
    test(`REQ-LEV-01 / REQ-LEV-02 / REQ-NFR-05: pannello, dettagli, impostazioni, ${id}`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      const shot = async (name: string) => {
        if (!SHOTS) return;
        mkdirSync(SHOTS, { recursive: true });
        await page.screenshot({ path: `${SHOTS}/${name}-${id}.png` });
      };
      await home(page);
      await page.evaluate(() => document.fonts.ready);
      await shot('home');
      await button(page, /^Livello:/).click();
      await expect(panel(page)).toBeVisible();
      await shot('pannello');
      expect(await problems(page, 'dialog button')).toEqual([]);
      expect(await lowContrast(page, 'dialog :is(h2, p, .level-chip)')).toEqual([]);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(550);

      // Il nome di variante più lungo.
      await open(page, 'Corpo intero rapido');
      await head(page, 'Flessioni sulle ginocchia').click();
      await button(page, /^Più difficile/).click();
      await expect(head(page, 'Flessioni lente in discesa')).toContainText('Scelta personale');
      await head(page, 'Flessioni lente in discesa').scrollIntoViewIfNeeded();
      await shot('dettagli');
      expect(await problems(page, '.pre-variants button, .level-button')).toEqual([]);
      expect(
        await lowContrast(page, '.pre-variants :is(b, span), .pre-text em, .level-button'),
      ).toEqual([]);

      await home(page);
      await button(page, 'Impostazioni').click();
      await expect(page.locator('.set-choice')).toHaveCount(1);
      await shot('impostazioni');
      expect(await problems(page, '.set-undo, .set-all, .set-chips button')).toEqual([]);
      expect(await lowContrast(page, '.set-choice span, .set-undo, .set-sub')).toEqual([]);
      expect(await page.locator('main').evaluate((el) => el.scrollWidth)).toBe(width);
    });
  }
}
