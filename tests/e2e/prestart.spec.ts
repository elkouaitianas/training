/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';
import { workoutsAt } from '../../src/content';

const sizes = [
  [360, 640],
  [640, 360],
  [800, 1280],
  [1920, 1080],
] as const;

// Le dimensioni sono fissate dal test: basta un progetto.
test.beforeEach(({ browserName }, info) => {
  expect(browserName).toBe('chromium');
  test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
});

/** Ogni elemento, portato in vista, sta nello schermo, non è tagliato e non è coperto. */
function problems(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    const selector =
      'h1, h3, .pre-body li, button, output, .pre-sum b, .pre-sum span, .pre-preview';
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      // Le righe del pannello chiuso non ci sono: si misurano a pannello aperto.
      if (el.closest('[hidden]')) continue;
      el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect();
      const label = el.getAttribute('aria-label') ?? el.textContent!.slice(0, 40);
      if (r.width <= 0 || r.height <= 0) found.push(`${label}: vuoto`);
      if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight)
        found.push(`${label}: fuori schermo`);
      if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0)
        found.push(`${label}: tagliato`);
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (!el.contains(hit)) found.push(`${label}: coperto`);
      if (el.tagName === 'BUTTON' && (r.width < 48 || r.height < 48))
        found.push(`${label}: più piccolo di 48 px`);
    }
    return found;
  });
}

for (const theme of ['dark', 'light'] as const) {
  for (const [width, height] of sizes) {
    const id = `prestart-${theme}-${width}x${height}`;
    test(`REQ-PRE-01 / REQ-PRE-02 / REQ-PRE-03: ${id}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height });
      // Movimento ridotto: la freccia non ruota mentre si misura.
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('./?fixture=prestart');
      await page.evaluate(() => document.fonts.ready);
      const shot = async (suffix: string) => {
        const path = info.outputPath(`${id}${suffix}.png`);
        await page.screenshot({ path });
        await info.attach(`${id}${suffix}`, { path, contentType: 'image/png' });
      };
      await shot('');
      await expect(page.getByRole('button', { name: 'Inizia' })).toBeInViewport({ ratio: 1 });
      expect(await problems(page)).toEqual([]);

      await page.locator('.pre-rounds').click();
      await expect(page.getByRole('button', { name: 'Giri: più' })).toBeVisible();
      await shot('-giri');
      expect(await problems(page)).toEqual([]);

      // Ogni riga, dal fondo: aperta, il suo nome è in vista; una sola aperta per volta.
      const rows = page.locator('.pre-head');
      for (let i = (await rows.count()) - 1; i >= 0; i--) {
        await rows.nth(i).click();
        await expect(rows.nth(i)).toBeInViewport({ ratio: 1 });
      }
      await expect(page.locator('.pre-body')).toHaveCount(1);
      await shot('-aperto');
      expect(await problems(page)).toEqual([]);
    });
  }
}

test('REQ-PRE-03: la durata si aggiorna subito', async ({ page }) => {
  await page.goto('./?fixture=prestart');
  const duration = page.getByTestId('duration');
  await expect(duration).toHaveText('7:48');
  await page.locator('.pre-rounds').click();
  await page.getByRole('button', { name: 'Giri: più' }).click();
  await expect(duration).toHaveText('9:27');
});

test('REQ-UI-01 / REQ-NFR-05: contrasti e contorno del fuoco nei due temi', async ({ page }) => {
  for (const colorScheme of ['dark', 'light'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('./?fixture=prestart');
    await expect(page.locator('.pre-text').first()).toBeVisible();
    const ratios = await page.evaluate(() => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const lum = (color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => {
          const c = v / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const ratio = (a: string, b: string) => {
        const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
        return (hi! + 0.05) / (lo! + 0.05);
      };
      const style = (selector: string) => getComputedStyle(document.querySelector(selector)!);
      const bg = style('.prestart').backgroundColor;
      return [
        ratio(style('.prestart h1').color, bg),
        ratio(style('.pre-text span').color, bg),
        ratio(style('.pre-start').color, style('.pre-start').backgroundColor),
      ];
    });
    for (const value of ratios) expect(value).toBeGreaterThanOrEqual(7);
    await page.keyboard.press('Tab');
    const back = page.getByRole('button', { name: 'Indietro' });
    await expect(back).toBeFocused();
    await expect(back).toHaveCSS('outline-style', 'solid');
    await expect(back).toHaveCSS('outline-width', '3px');
  }
});

test('REQ-NFR-05: al limite il fuoco resta sul pulsante', async ({ page }) => {
  await page.goto('./?fixture=prestart');
  const duration = page.getByTestId('duration');
  await page.locator('.pre-rounds').click();
  for (const name of ['Riposo tra giri, secondi: meno', 'Giri: meno']) {
    const button = page.getByRole('button', { name });
    await button.focus();
    for (let i = 0; i < 80 && (await button.getAttribute('aria-disabled')) !== 'true'; i++)
      await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await expect(button).toBeFocused();
    await expect(button).toHaveCSS('opacity', '0.35');
    const before = await duration.textContent();
    await page.keyboard.press('Enter');
    await expect(duration).toHaveText(before!);
    await expect(button).toBeFocused();
  }
});

test('REQ-PRE-04: Inizia, poi 3-2-1, poi il primo esercizio', async ({ page }) => {
  await page.clock.install();
  await page.goto('./?fixture=prestart');
  await page.getByRole('button', { name: 'Inizia' }).click();
  const count = page.locator('.run-countdown .l-empty .run-count');
  for (const n of ['3', '2', '1']) {
    await expect(count).toHaveText(n);
    await page.clock.runFor(1000);
  }
  await expect(page.locator('.l-empty .run-name')).toHaveText('Flessioni sulle ginocchia');
  await expect(count).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Pausa' })).toBeVisible();
});

test('REQ-RUN-09: Home, Prima della partenza, Inizia, Indietro, pausa', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await page.locator('.all-row', { hasText: 'Corpo intero rapido' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Corpo intero rapido');
  await page.getByRole('button', { name: 'Inizia' }).click();
  await expect(page.locator('main.run')).toBeVisible();

  const entry = () => page.evaluate(() => (history.state as { screen: string }).screen);
  const title = page.getByRole('heading', { level: 1 });
  // Più volte di seguito, anche senza altri tocchi: la sessione resta.
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => history.back());
    await expect(title).toHaveText('In pausa');
    await expect.poll(entry).toBe('session');
  }
  await page.getByRole('button', { name: 'Riprendi' }).click();
  await expect(page.locator('main.run')).toBeVisible();
  await page.goBack();
  await expect(title).toHaveText('In pausa');
  await expect.poll(entry).toBe('session');

  await page.getByRole('button', { name: 'Termina allenamento' }).click();
  await page.getByRole('button', { name: 'Sì, termina' }).click();
  await page.getByRole('button', { name: 'Fine' }).click();
  await expect(page.getByRole('button', { name: 'Tutti gli allenamenti' })).toBeVisible();
  await expect.poll(entry).toBe('home');
});

/* D-101: l'elenco è subito visibile. App vera, con il pulsante del livello. */

const LEVEL_NAMES = ['Principiante', 'Intermedio', 'Avanzato'] as const;

async function pickLevel(page: Page, level: string) {
  await page.getByRole('button', { name: /^Livello:/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: level }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  // Per 500 ms i tocchi sulla pagina non valgono.
  await page.waitForTimeout(550);
}

async function details(page: Page, workout: string) {
  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await page.locator('.all-row', { hasText: workout }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(workout);
}

/** Esercizi interi tra l'intestazione e "Inizia", senza scorrere. */
const wholeRows = (page: Page) =>
  page.evaluate(() => {
    const top = document.querySelector('.prestart .top-bar')!.getBoundingClientRect().bottom;
    const bottom = document.querySelector('.pre-dock')!.getBoundingClientRect().top;
    return [...document.querySelectorAll('.pre-head')].filter((row) => {
      const r = row.getBoundingClientRect();
      return r.top >= top && r.bottom <= bottom;
    }).length;
  });

for (const level of LEVEL_NAMES) {
  test(`REQ-PRE-01 / D-101: elenco subito visibile, 13 allenamenti, ${level}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto('./');
    await pickLevel(page, level);
    const all = workoutsAt('principiante');
    expect(all).toHaveLength(13);
    for (const { name } of all) {
      for (const [width, height, least] of [
        [360, 640, 2],
        [412, 915, 4],
      ] as const) {
        await page.setViewportSize({ width, height });
        await details(page, name);
        await page.evaluate(() => document.fonts.ready);
        expect(await wholeRows(page), `${name} ${width}x${height}`).toBeGreaterThanOrEqual(least);
        // Livello e giri stanno su una riga sola.
        const [level1, rounds1] = await Promise.all(
          ['.level-button', '.pre-rounds'].map((sel) => page.locator(sel).boundingBox()),
        );
        expect(rounds1!.y, `${name} ${width}x${height}`).toBe(level1!.y);
        // Tutte le righe sono del livello scelto o dicono il loro.
        await expect(page.locator('.pre-text', { hasText: level.toLowerCase() })).toHaveCount(0);
        await expect(page.locator('.pre-rounds')).toHaveText(/^\d+ gir[oi], /);
        // Di nuovo dalla Home: il livello resta salvato.
        await page.setViewportSize({ width: 412, height: 915 });
        await page.goto('./');
      }
    }
  });
}

/** Testo ingrandito, come la scelta "dimensione carattere" del telefono. */
const enlarge = (page: Page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll<HTMLElement>('.prestart, .prestart *')];
    const sizes = all.map((el) => parseFloat(getComputedStyle(el).fontSize));
    all.forEach((el, i) => (el.style.fontSize = `${sizes[i]! * 1.5}px`));
  });

/** Testi e comandi tagliati in larghezza, piccoli o fuori dallo schermo dopo lo scorrimento. */
const cut = (page: Page) =>
  page.evaluate(() => {
    const selector =
      '.prestart :is(h1, button, output, p, .pre-sum b, .pre-text b, .pre-text span, .pre-stepper span)';
    const found: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      if (el.closest('[hidden]') || !el.textContent!.trim()) continue;
      el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect();
      const label = el.textContent!.slice(0, 40);
      if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight)
        found.push(`${label}: fuori schermo`);
      if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
        found.push(`${label}: tagliato`);
      if (el.tagName === 'BUTTON' && (r.width < 48 || r.height < 48))
        found.push(`${label}: più piccolo di 48 px`);
    }
    return found;
  });

for (const [width, height, big] of [
  [320, 568, false],
  [640, 360, false],
  [320, 640, true],
  [360, 640, true],
] as const) {
  const id = `${width}x${height}${big ? ', testo al 150%' : ''}`;
  test(`REQ-PRE-01 / REQ-PRE-03 / REQ-PRE-04: nessun taglio a ${id}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 412, height: 915 });
    await page.goto('./?coach=1');
    // A livello intermedio questi due hanno l'interruttore del Coach.
    await pickLevel(page, 'Intermedio');
    for (const name of ['Cardio a intervalli', 'Circuito classico', 'Gambe e glutei']) {
      await page.setViewportSize({ width: 412, height: 915 });
      await page.goto('./?coach=1');
      await details(page, name);
      await expect(page.getByRole('switch', { name: 'Coach' })).toHaveCount(
        name === 'Cardio a intervalli' ? 0 : 1,
      );
      await page.setViewportSize({ width, height });
      if (big) await enlarge(page);
      expect(await cut(page), name).toEqual([]);
      await page.locator('.pre-rounds').click();
      await expect(page.getByRole('button', { name: 'Giri: più' })).toBeVisible();
      expect(await cut(page), `${name}, pannello aperto`).toEqual([]);
    }
  });
}

test('REQ-PRE-01 / REQ-PRE-03: l’interruttore del Coach resta sopra l’elenco', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto('./?coach=1');
  await pickLevel(page, 'Intermedio');
  await details(page, 'Circuito classico');
  const coach = page.getByRole('switch', { name: 'Coach' });
  const first = page.locator('.pre-head').first();
  expect((await coach.boundingBox())!.y).toBeLessThan((await first.boundingBox())!.y);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`REQ-PRE-04 / REQ-UI-01: "Inizia" giallo come nella Home, ${colorScheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('./');
    const yellow = await page
      .locator('.l-full .home-start')
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    await details(page, 'Circuito classico');
    const start = page.getByRole('button', { name: 'Inizia' });
    await expect(start).toHaveCSS('background-color', yellow);
    const { text, edge } = await start.evaluate((el) => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const lum = (color: string) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => {
          const c = v / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const ratio = (a: string, b: string) => {
        const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
        return (hi! + 0.05) / (lo! + 0.05);
      };
      const own = getComputedStyle(el);
      const bg = getComputedStyle(el.closest('.prestart')!).backgroundColor;
      return {
        text: ratio(own.color, own.backgroundColor),
        // Il bordo, o il colore stesso, si distingue dallo sfondo.
        edge: Math.max(
          parseFloat(own.borderTopWidth) >= 2 ? ratio(own.borderTopColor, bg) : 0,
          ratio(own.backgroundColor, bg),
        ),
      };
    });
    expect(text).toBeGreaterThanOrEqual(4.5);
    expect(edge).toBeGreaterThanOrEqual(3);
  });
}

test('REQ-RUN-09 / D-101: nel conto dopo "Riprendi", Indietro torna alla pausa', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('./');
  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await page.locator('.all-row', { hasText: 'Corpo intero rapido' }).click();
  await page.getByRole('button', { name: 'Inizia' }).click();
  await page.clock.runFor(600);
  await page.getByRole('button', { name: 'Salta preparazione' }).click();
  await page.getByRole('button', { name: 'Pausa' }).click();
  await page.getByRole('button', { name: 'Riprendi' }).click();
  const resuming = page.locator('.run-resume');
  await expect(resuming).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('In pausa');
  await expect
    .poll(() => page.evaluate(() => (history.state as { screen: string }).screen))
    .toBe('session');
  await page.clock.runFor(5000);
  await expect(resuming).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('In pausa');
});
