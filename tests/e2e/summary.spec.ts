/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';
import { checkScreen } from './screen';

/* Il finale (REQ-RUN-15) sulle pagine di prova `summary` e `summary-ended`, e nell'app vera. */

// Le dimensioni sono fissate dal test: basta un progetto.
test.beforeEach(({ browserName }, info) => {
  expect(browserName).toBe('chromium');
  test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
});

const SIZES = [
  [360, 640],
  [640, 360],
  [412, 915],
  [800, 1280],
  [1920, 1080],
] as const;

const fine = (page: Page) => page.getByRole('button', { name: 'Fine' });

async function open(page: Page, name: string, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(`./?fixture=${name}`);
  await expect(page.locator('main.summary')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

/** La parte che scorre non ha nulla sotto il bordo. */
const overflow = (page: Page) =>
  page.locator('.summary-scroll').evaluate((el) => el.scrollHeight - el.clientHeight);

for (const name of ['summary', 'summary-ended', 'summary-coach']) {
  for (const [width, height] of SIZES) {
    test(`REQ-RUN-15: ${name} ${width}x${height}, tutto in vista senza scorrere`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await open(page, name, width, height);
      await checkScreen(page, `${name} ${width}x${height}`);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      for (const part of ['h1', '.summary-figure', '.summary-time', '.summary-days']) {
        await expect(page.locator(part), part).toBeInViewport({ ratio: 1 });
      }
      await expect(fine(page)).toBeInViewport({ ratio: 1 });
    });
  }

  test(`REQ-RUN-15: ${name}, testo al 150% a 360x640: "Fine" resta raggiungibile`, async ({
    page,
  }) => {
    await open(page, name, 360, 640);
    await page.addStyleTag({ content: 'html { font-size: 150% !important; }' });
    await expect(fine(page)).toBeInViewport({ ratio: 1 });
    // Il contenuto può scorrere, non si taglia di lato.
    const cut = await page.evaluate(() =>
      [...document.querySelectorAll('main, main h1, main p, main ul, main li, main button')].filter(
        (el) => el.scrollWidth > el.clientWidth + 1,
      ),
    );
    expect(cut).toHaveLength(0);
    await page.locator('.summary-days').scrollIntoViewIfNeeded();
    // Lo scorrimento si ferma su frazioni di pixel.
    await expect(page.locator('.summary-days')).toBeInViewport({ ratio: 0.98 });
    await page.locator('h1').scrollIntoViewIfNeeded();
    await expect(page.locator('h1')).toBeInViewport({ ratio: 1 });
    await fine(page).click({ trial: true });
  });
}

/** Durata complessiva (ms) delle animazioni in corso nel finale. */
const animations = (page: Page) =>
  page.evaluate(() =>
    document
      .querySelector('main')!
      .getAnimations({ subtree: true })
      .map((a) => Number(a.effect!.getComputedTiming().endTime)),
  );

test('REQ-RUN-15: la figura si muove all’arrivo per meno di 2 s, poi è ferma', async ({ page }) => {
  await open(page, 'summary', 412, 915);
  const times = await animations(page);
  expect(times.length).toBeGreaterThan(0);
  expect(Math.max(...times)).toBeLessThan(2000);
  // "Fine" si tocca subito, durante l'animazione.
  await fine(page).click({ trial: true, timeout: 500 });
  await expect.poll(() => animations(page), { timeout: 4000 }).toEqual([]);
});

for (const [name, reducedMotion] of [
  ['summary', 'reduce'],
  ['summary-ended', 'no-preference'],
] as const) {
  test(`REQ-RUN-15: ${name}, "${reducedMotion}": figura ferma da subito`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await open(page, name, 412, 915);
    await expect(page.locator('.summary-figure')).toBeVisible();
    expect(await animations(page)).toEqual([]);
  });
}

test('REQ-RUN-15 / REQ-HIST-01: nell’app la settimana arriva senza spostare il resto', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // Domenica 1 marzo 2026.
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./');
  // La lettura dello storico aspetta il via della prova.
  await page.evaluate(() => {
    const original = IDBIndex.prototype.getAll;
    const cursor = IDBIndex.prototype.openCursor;
    const held: (() => void)[] = [];
    Object.assign(window, { release: () => held.splice(0).forEach((run) => run()), held });
    for (const [key, real] of [
      ['getAll', original],
      ['openCursor', cursor],
    ] as const) {
      Object.defineProperty(IDBIndex.prototype, key, {
        value(this: IDBIndex, ...args: unknown[]) {
          const request = (real as (...a: unknown[]) => IDBRequest).apply(this, args);
          let handler: ((event: Event) => void) | null = null;
          request.addEventListener('success', (event) => {
            held.push(() => handler?.call(request, event));
          });
          Object.defineProperty(request, 'onsuccess', {
            set: (next: (event: Event) => void) => (handler = next),
            get: () => handler,
          });
          return request;
        },
      });
    }
  });
  await page.getByRole('button', { name: 'Inizia' }).click();
  await page.clock.runFor(61_000);
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.getByRole('button', { name: 'Termina allenamento' }).click();
  await page.getByRole('button', { name: 'Sì, termina' }).click();
  await expect(page.locator('.summary-state')).toHaveText('Interrotto');
  const boxes = () =>
    page.evaluate(() =>
      ['h1', '.summary-state', '.summary-figure', '.summary-time', '.summary-counts', 'button'].map(
        (s) => {
          const { x, y, width, height } = document.querySelector(s)!.getBoundingClientRect();
          return [x, y, width, height];
        },
      ),
    );
  const week = page.locator('.summary-week');
  await expect(week).toBeHidden();
  const before = await boxes();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { held: unknown[] }).held.length))
    .toBeGreaterThan(0);
  await page.evaluate(() => (window as unknown as { release: () => void }).release());
  await expect(week).toBeVisible();
  await expect(page.locator('.summary-ordinal')).toHaveText('Primo della settimana');
  await expect(page.locator('.summary-days li[data-done]')).toHaveText(/Domenica, fatto/);
  expect(await boxes()).toEqual(before);
});
