/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

const sizes = [
  [360, 640],
  [390, 780],
  [640, 360],
  [800, 1280],
  [1920, 1080],
] as const;

const title = (page: Page) => page.getByRole('heading', { level: 1 });
const proposal = (page: Page) => page.getByRole('heading', { level: 2 });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const word = (page: Page) => page.getByRole('button', { name: /cambia categoria/ });
const minutes = (page: Page) => page.locator('.l-empty .home-minutes');
const entry = (page: Page) => page.evaluate(() => (history.state as { screen: string }).screen);
/** Frazione piena dello strato sopra, dallo stile calcolato. */
const fill = (page: Page) =>
  page
    .locator('.l-full')
    .evaluate((el) => 1 - parseFloat(getComputedStyle(el).clipPath.slice(6)) / 100);

async function chooseCategory(page: Page, name: string) {
  await word(page).click();
  await page.getByRole('dialog').getByRole('button', { name }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  // Per 500 ms la Home ignora i tocchi.
  await page.waitForTimeout(600);
}

test("REQ-HOME-01: all'apertura c'è la proposta, senza schermate intermedie", async ({ page }) => {
  await page.goto('./');
  await expect(minutes(page)).toHaveText('20');
  await expect(proposal(page)).toHaveText('Cardio a intervalli');
  await expect(button(page, 'Inizia')).toBeEnabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // Il livello iniziale, in alto a sinistra (REQ-LEV-01).
  await expect(button(page, 'Livello: Principiante')).toBeVisible();
});

test('REQ-HOME-02 / REQ-HOME-03 / REQ-HOME-04: i filtri sui 13 workout veri', async ({ page }) => {
  await page.goto('./');
  await button(page, 'Tutti gli allenamenti').click();
  const names = page.locator('.all-row b');
  await expect(names).toHaveCount(13);
  await expect(page.locator('.all-row svg')).toHaveCount(13);
  await expect(page.locator('.all-row').first()).toHaveText('Corpo intero rapido 11 minuti');
  const category = page.getByRole('group', { name: 'Categoria' });
  const duration = page.getByRole('group', { name: 'Durata' });

  for (const [value, expected] of [
    ['Full Body', ['Corpo intero rapido', 'Corpo intero completo', 'Circuito classico']],
    ['Parte alta', ['Braccia e spalle', 'Petto, spalle e schiena']],
    ['Parte bassa', ['Gambe e glutei', 'Gambe forti e stabili']],
    ['Core', ['Addome in azione', 'Core e controllo']],
    ['Cardio', ['Cardio rapido', 'Cardio a intervalli']],
    ['Mobilità', ['Risveglio in movimento', 'Mobilità e allungamento']],
  ] as const) {
    await category.getByRole('button', { name: value }).click();
    await expect(names).toHaveText([...expected]);
  }

  await category.getByRole('button', { name: 'Tutti' }).click();
  await duration.getByRole('button', { name: '10–15 min' }).click();
  await expect(names).toHaveText([
    'Corpo intero rapido',
    'Braccia e spalle',
    'Gambe e glutei',
    'Addome in azione',
    'Cardio rapido',
    'Risveglio in movimento',
    'Circuito classico',
  ]);
  await duration.getByRole('button', { name: '20–30 min' }).click();
  await expect(names).toHaveText([
    'Corpo intero completo',
    'Petto, spalle e schiena',
    'Gambe forti e stabili',
    'Core e controllo',
    'Cardio a intervalli',
    'Mobilità e allungamento',
  ]);
  await category.getByRole('button', { name: 'Core' }).click();
  await expect(names).toHaveText(['Core e controllo']);
});

test('REQ-HOME-06: il tasto Indietro del telefono torna alla home da ogni schermata', async ({
  page,
}) => {
  await page.goto('./');
  for (const [name, heading] of [
    ['Storico', 'Storico'],
    ['Impostazioni', 'Impostazioni'],
    ['Tutti gli allenamenti', 'Tutti gli allenamenti'],
    ['Vedi esercizi', 'Cardio a intervalli'],
  ] as const) {
    await button(page, name).click();
    await expect(title(page)).toHaveText(heading);
    await page.goBack();
    await expect(button(page, name)).toBeVisible();
  }
  await button(page, 'Tutti gli allenamenti').click();
  await button(page, 'Chiudi').click();
  await expect(minutes(page)).toHaveText('20');
});

test('REQ-HOME-01: elenco, dettagli, Indietro ritrova filtri e scorrimento; ricaricamento', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./');
  await button(page, '5 minuti in più').click();
  await button(page, 'Tutti gli allenamenti').click();
  await page.getByRole('button', { name: '20–30 min' }).click();
  const list = page.locator('main.all-list');
  await page.locator('.all-row').last().scrollIntoViewIfNeeded();
  const top = await list.evaluate((el) => el.scrollTop);
  expect(top).toBeGreaterThan(0);
  await page.locator('.all-row').last().click();
  await expect(title(page)).toHaveText('Mobilità e allungamento');
  await page.goBack();
  await expect(list).toHaveJSProperty('scrollTop', top);
  await expect(button(page, '20–30 min')).toHaveAttribute('aria-pressed', 'true');
  await page.goBack();
  await expect(minutes(page)).toHaveText('25');

  for (const name of ['Tutti gli allenamenti', 'Vedi esercizi', 'Storico']) {
    await button(page, name).click();
    await page.reload();
    await expect(minutes(page)).toHaveText('20');
    await expect.poll(() => entry(page)).toBe('home');
  }
});

test('REQ-RUN-09 / REQ-PRE-04: Inizia dalla Home, Indietro, pausa, fine, Home, Avanti', async ({
  page,
}) => {
  await page.goto('./');
  await button(page, 'Inizia').click();
  await expect(page.locator('.run-countdown .l-empty .run-count')).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await page.evaluate(() => history.back());
    await expect(title(page)).toHaveText('In pausa');
    await expect.poll(() => entry(page)).toBe('session');
  }
  await button(page, 'Termina allenamento').click();
  await button(page, 'Sì, termina').click();
  await button(page, 'Fine').click();
  await expect(minutes(page)).toHaveText('20');
  await expect.poll(() => entry(page)).toBe('home');
  // "Avanti" non riapre l'allenamento: mostra i dettagli.
  await page.goForward();
  await expect(title(page)).toHaveText('Cardio a intervalli');
  await expect.poll(() => entry(page)).toBe('prestart');
  await page.goBack();
  await expect(minutes(page)).toHaveText('20');
});

test('REQ-RUN-09: elenco, dettagli, Inizia, fine: sempre alla Home', async ({ page }) => {
  await page.goto('./');
  await button(page, 'Tutti gli allenamenti').click();
  await page.locator('.all-row', { hasText: 'Gambe e glutei' }).click();
  await button(page, 'Inizia').click();
  await expect(page.locator('main.run')).toBeVisible();
  await page.goBack();
  await expect(title(page)).toHaveText('In pausa');
  await button(page, 'Termina allenamento').click();
  await button(page, 'Sì, termina').click();
  await button(page, 'Fine').click();
  await expect(minutes(page)).toHaveText('20');
  await expect.poll(() => entry(page)).toBe('home');
});

test('REQ-SUG-01 / REQ-UI-02: il pannello è modale, si chiude e rende il fuoco', async ({
  page,
}) => {
  await page.goto('./');
  // Il primo Tab non deve precedere il disegno della Home.
  await button(page, 'Inizia').waitFor();
  const dialog = page.getByRole('dialog', { name: 'Per cosa ti alleni?' });
  // Ordine del fuoco.
  for (const name of [
    'Livello: Principiante',
    'Storico',
    'Impostazioni',
    'allenarmi: cambia categoria',
    '5 minuti in meno',
    '5 minuti in più',
    'Inizia',
    'Vedi esercizi',
    'Tutti gli allenamenti',
  ]) {
    await page.keyboard.press('Tab');
    await expect(button(page, name)).toBeFocused();
  }
  for (const close of ['Escape', 'Indietro', 'sfondo']) {
    await word(page).focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    for (const chip of await dialog.getByRole('button').all()) {
      const box = (await chip.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
    }
    // Il resto della pagina non è raggiungibile.
    const reachable = await page.locator('.level .l-empty .home-start').evaluate((el) => {
      const before = document.activeElement;
      (el as HTMLElement).focus();
      const focused = document.activeElement !== before;
      const { x, y, width, height } = el.getBoundingClientRect();
      return focused || el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    });
    expect(reachable).toBe(false);
    if (close === 'Escape') await page.keyboard.press('Escape');
    if (close === 'Indietro') await page.goBack();
    if (close === 'sfondo') await page.mouse.click(5, 5);
    await expect(dialog).toBeHidden();
    await expect(word(page)).toBeFocused();
    await expect.poll(() => page.evaluate(() => history.state)).toEqual({ screen: 'home' });
  }
});

/** Ogni caso riapre il pannello mentre una chiusura è ancora in corso. */
for (const [moment, script] of [
  [
    'prima dell’evento close (Esc, sfondo, scelta)',
    (dialog: HTMLDialogElement, word: HTMLElement) => {
      dialog.close();
      word.click();
    },
  ],
  [
    'dopo close, prima di popstate',
    (dialog: HTMLDialogElement, word: HTMLElement) => {
      // Il gestore dell'app è già registrato: questo arriva dopo.
      dialog.addEventListener('close', () => word.click(), { once: true });
      dialog.close();
    },
  ],
  [
    'dopo Indietro, prima dell’evento close',
    (dialog: HTMLDialogElement, word: HTMLElement) => {
      new MutationObserver((_, observer) => {
        observer.disconnect();
        word.click();
      }).observe(dialog, { attributeFilter: ['open'] });
      history.back();
    },
  ],
  [
    'riaperto e richiuso prima di popstate, poi riaperto',
    (dialog: HTMLDialogElement, word: HTMLElement) => {
      dialog.addEventListener(
        'close',
        () => {
          word.click();
          dialog.close();
          dialog.addEventListener('close', () => word.click(), { once: true });
        },
        { once: true },
      );
      dialog.close();
    },
  ],
] as const) {
  test(`REQ-SUG-01 / REQ-UI-02: pannello riaperto ${moment}: resta aperto`, async ({ page }) => {
    await page.goto('./');
    const dialog = page.getByRole('dialog', { name: 'Per cosa ti alleni?' });
    const where = () =>
      page.evaluate(() => [
        (window as unknown as { navigation: { currentEntry: { index: number } } }).navigation
          .currentEntry.index,
        history.length,
        history.state as unknown,
      ]);
    const [index, length] = (await where()) as [number, number];
    const open = [index + 1, length + 1, { screen: 'home', sheet: true }];
    await word(page).click();
    await expect.poll(where).toEqual(open);

    await dialog.evaluate((node, source) => {
      const word = document.querySelector<HTMLElement>('.l-empty .home-word')!;
      (0, eval)(`(${source})`)(node, word);
    }, script.toString());
    // Lascia arrivare tutti gli eventi in ritardo.
    await page.waitForTimeout(300);
    await expect(dialog).toBeVisible();
    expect(await where()).toEqual(open);

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect.poll(where).toEqual([index, length + 1, { screen: 'home' }]);
  });
}

test('REQ-HOME-05: − e + da tastiera, fino ai limiti, con il colore', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await expect.poll(() => fill(page)).toBeCloseTo(0.67, 3);
  await button(page, '5 minuti in meno').focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Enter');
  await expect(minutes(page)).toHaveText('10');
  await expect.poll(() => fill(page)).toBeCloseTo(0.45, 3);
  // Al limite il pulsante è disattivato ma tiene il fuoco.
  await expect(button(page, '5 minuti in meno')).toBeDisabled();
  await expect(button(page, '5 minuti in meno')).toBeFocused();
  await button(page, '5 minuti in più').focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('Space');
  await expect(minutes(page)).toHaveText('30');
  await expect.poll(() => fill(page)).toBeCloseTo(0.89, 3);
  await expect(button(page, '5 minuti in più')).toBeDisabled();
});

for (const [width, height] of [
  [412, 915],
  [360, 780],
  [390, 844],
  [360, 640],
] as const) {
  test(`REQ-HOME-05: a 20 minuti il colore non taglia la frase, ${width}x${height}`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(() => fill(page)).toBeCloseTo(0.67, 3);
    // Altezza dell'inchiostro di "minuti per …", su una o più righe.
    const { top, bottom } = await page
      .locator('.l-empty .home-say')
      .nth(1)
      .evaluate((say) => {
        const style = getComputedStyle(say);
        const pen = document.createElement('canvas').getContext('2d')!;
        pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const ink = pen.measureText('minuti per allenarmi');
        const box = say.getBoundingClientRect();
        const line = parseFloat(style.lineHeight);
        const lead = (line - ink.fontBoundingBoxAscent - ink.fontBoundingBoxDescent) / 2;
        const first = box.top + lead + ink.fontBoundingBoxAscent;
        const last = first + (Math.round(box.height / line) - 1) * line;
        return {
          top: first - ink.actualBoundingBoxAscent,
          bottom: last + ink.actualBoundingBoxDescent,
        };
      });
    const edge = height * (1 - 0.67);
    expect(edge < top - 2 || edge > bottom + 2, `bordo ${edge}, frase ${top}–${bottom}`).toBe(true);
  });
}

test('REQ-NFR-05: con "riduci animazioni" figura ferma e colore senza scivolamento', async ({
  page,
}) => {
  const figure = page.locator('.l-empty .home-stage svg');
  const pose = () => figure.innerHTML();
  await page.goto('./');
  await expect(page.locator('.l-full')).toHaveCSS('transition-duration', '0.25s');
  const first = await pose();
  await expect.poll(pose).not.toBe(first);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(page.locator('.l-full')).toHaveCSS('transition-duration', '0s');
  const still = await pose();
  await page.waitForTimeout(400);
  expect(await pose()).toBe(still);
});

test.describe('gesti con il dito', () => {
  test.skip(({ hasTouch }) => !hasTouch, 'serve lo schermo tattile');

  /** Tocco vero del browser: parte da `name`, va in su di `up` px e si alza. */
  async function swipe(page: Page, name: string, up: number, steps = 6) {
    const box = (await button(page, name).boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const cdp = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', py?: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: py === undefined ? [] : [{ x, y: py }],
      });
    await send('touchStart', y);
    for (let i = 1; i <= steps && up !== 0; i++) await send('touchMove', y - (up * i) / steps);
    await send('touchEnd');
    await cdp.detach();
  }

  for (const name of ['Inizia', 'Vedi esercizi', 'Tutti gli allenamenti', '5 minuti in meno']) {
    test(`REQ-HOME-05: trascinamento partito da "${name}": cambia i minuti e basta`, async ({
      page,
    }) => {
      await page.goto('./');
      const height = page.viewportSize()!.height;
      await swipe(page, name, height * 0.15);
      await expect(minutes(page)).toHaveText('25');
      await expect(proposal(page)).toBeVisible();
      await expect(page.locator('main.level-home')).toBeVisible();
      await expect.poll(() => fill(page)).toBeCloseTo(0.89 - 0.44 / 4, 3);
      await swipe(page, name, -height * 0.6);
      await expect(minutes(page)).toHaveText('10');
      expect(await entry(page)).toBe('home');
    });
  }

  test('REQ-HOME-05 / REQ-HOME-01: un tocco breve su "Inizia" avvia', async ({ page }) => {
    await page.goto('./');
    await swipe(page, 'Inizia', 5, 1);
    await expect(page.locator('.run-countdown .l-empty .run-count')).toBeVisible();
  });

  test('REQ-HOME-05 / REQ-UI-02: i pulsanti coperti dal colore rispondono', async ({ page }) => {
    await page.goto('./');
    await button(page, '5 minuti in più').tap();
    await button(page, '5 minuti in più').tap();
    await expect(minutes(page)).toHaveText('30');
    await expect.poll(() => fill(page)).toBeCloseTo(0.89, 3);
    // − e la categoria sono sotto il colore.
    await button(page, '5 minuti in meno').tap();
    await expect(minutes(page)).toHaveText('25');
    await word(page).tap();
    await expect(page.getByRole('dialog')).toBeVisible();
  });
});

/** Testi e pulsanti della home: dentro lo schermo, interi, non coperti e non sovrapposti. */
function problems(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    const layer = document.querySelector('.l-empty:not(dialog)')!;
    const nodes = [
      ...layer.querySelectorAll<HTMLElement>(
        'button, .home-say, .home-minutes, .home-steps span, h2, .home-proposal > p, .home-stage svg',
      ),
    ];
    const boxes = nodes.map((el) => ({
      el,
      name: `${el.tagName} ${el.getAttribute('aria-label') ?? el.textContent!.slice(0, 30)}`,
      r: el.getBoundingClientRect(),
    }));
    for (const { el, name, r } of boxes) {
      if (r.width <= 0 || r.height <= 0) found.push(`${name}: vuoto`);
      if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight)
        found.push(`${name}: fuori schermo`);
      if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && el.tagName !== 'DIV')
        found.push(`${name}: tagliato`);
      if (el.tagName === 'BUTTON') {
        if (r.width < 48 || r.height < 48) found.push(`${name}: più piccolo di 48 px`);
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (!el.contains(hit)) found.push(`${name}: coperto`);
      }
    }
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) {
        // La barra condivide la riga con "Ho", che è largo tutta la colonna.
        if (a.el.contains(b.el) || b.el.contains(a.el) || /Storico|Impostazioni/.test(a.name))
          continue;
        const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (x > 1 && y > 1) found.push(`${a.name} sopra ${b.name}`);
      }
    }
    return found;
  });
}

/** Contrasto WCAG tra testo e sfondo nei due strati. */
function contrasts(page: Page) {
  return page.evaluate(() => {
    const light = (color: string) => {
      const [r, g, b] = color
        .match(/[\d.]+/g)!
        .slice(0, 3)
        .map((v) => {
          const c = Number(v) / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const ratio = (a: string, b: string) => {
      const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
      return (hi! + 0.05) / (lo! + 0.05);
    };
    return [...document.querySelectorAll<HTMLElement>('.level > div')].flatMap((layer) => {
      const start = getComputedStyle(layer.querySelector('.home-start')!);
      const style = getComputedStyle(layer);
      return [ratio(style.color, style.backgroundColor), ratio(start.color, start.backgroundColor)];
    });
  });
}

/** Nomi di allenamento e di categoria più lunghi, con i minuti (da 20) a cui sono proposti. */
const LONGEST = [
  ['Parte alta', 'Braccia e spalle', 20],
  ['Mobilità', 'Mobilità e allungamento', 20],
  ['Parte bassa', 'Gambe forti e stabili', 20],
  // A 20 minuti Full Body propone "Circuito classico", più corto.
  ['Full Body', 'Corpo intero rapido', 25],
] as const;

/** Controlla la Home con ognuno dei nomi di `LONGEST`; alla fine i minuti tornano 20. */
async function checkLongest(page: Page) {
  for (const [category, name, asked] of LONGEST) {
    await chooseCategory(page, category);
    if (asked === 25) await button(page, '5 minuti in più').click();
    await expect(proposal(page)).toHaveText(name);
    expect(await problems(page), category).toEqual([]);
    if (asked === 25) await button(page, '5 minuti in meno').click();
  }
}

for (const theme of ['dark', 'light'] as const) {
  for (const [width, height] of sizes) {
    const id = `home-${theme}-${width}x${height}`;
    test(`REQ-HOME-01 / REQ-HOME-05 / REQ-HOME-06 / REQ-UI-01 / REQ-UI-02: ${id}`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('./');
      await page.evaluate(() => document.fonts.ready);
      const path = info.outputPath(`${id}.png`);
      await page.screenshot({ path });
      await info.attach(id, { path, contentType: 'image/png' });
      expect(await problems(page)).toEqual([]);
      for (const ratio of await contrasts(page)) expect(ratio).toBeGreaterThanOrEqual(7);

      // Il colore è tutto lo schermo.
      expect(await page.locator('.l-full').boundingBox()).toEqual({ x: 0, y: 0, width, height });

      await checkLongest(page);
      // 30 minuti, Parte alta: il nome più lungo della categoria.
      await chooseCategory(page, 'Parte alta');
      await button(page, '5 minuti in più').click();
      await button(page, '5 minuti in più').click();
      await expect(proposal(page)).toHaveText('Petto, spalle e schiena');
      expect(await problems(page)).toEqual([]);

      await button(page, 'Tutti gli allenamenti').click();
      for (const control of await page.locator('main button').all()) {
        const box = (await control.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
      }
      for (const row of await page.locator('.all-row').all()) {
        expect(await row.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      }
      expect(await page.locator('main').evaluate((el) => el.scrollWidth)).toBe(width);
      await page.locator('.all-row').last().scrollIntoViewIfNeeded();
      await expect(page.locator('.all-row').last()).toBeInViewport({ ratio: 1 });
    });
  }
}

for (const [width, height] of [
  [640, 300],
  [640, 340],
  [568, 260],
] as const) {
  test(`REQ-HOME-05 / REQ-UI-02 / REQ-NFR-05: Home intera a ${width}x${height}`, async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('./');
    await page.evaluate(() => document.fonts.ready);
    await checkLongest(page);
  });
}

for (const moment of ['prima dell’evento close', 'dopo close, prima di popstate']) {
  test(`REQ-SUG-01 / REQ-HOME-06: un’altra schermata da tastiera ${moment}`, async ({ page }) => {
    await page.goto('./');
    const where = () =>
      page.evaluate(() => [
        (window as unknown as { navigation: { currentEntry: { index: number } } }).navigation
          .currentEntry.index,
        (history.state as { screen: string; sheet?: boolean }).screen,
      ]);
    const [index] = (await where()) as [number, string];
    await word(page).click();
    await page.getByRole('dialog').evaluate((node, late) => {
      // Clic senza puntatore, come da tastiera.
      const list = [...document.querySelectorAll<HTMLElement>('.l-empty button')].find(
        (el) => el.textContent === 'Tutti gli allenamenti',
      )!;
      if (late) node.addEventListener('close', () => list.click(), { once: true });
      (node as HTMLDialogElement).close();
      if (!late) list.click();
    }, moment.startsWith('dopo'));
    await expect(title(page)).toHaveText('Tutti gli allenamenti');
    await page.waitForTimeout(300);
    await expect(title(page)).toHaveText('Tutti gli allenamenti');
    expect(await where()).toEqual([index + 1, 'list']);
    await page.goBack();
    await expect(minutes(page)).toHaveText('20');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect.poll(where).toEqual([index, 'home']);
  });
}

test('REQ-HOME-03: al ritorno la pastiglia scelta dell’elenco è visibile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('./');
  await button(page, 'Tutti gli allenamenti').click();
  const chips = [button(page, 'Mobilità'), button(page, '20–30 min')];
  for (const chip of chips) await chip.click();
  await page.locator('.all-row').last().click();
  await page.goBack();
  for (const chip of chips) await expect(chip).toBeInViewport({ ratio: 1 });
  // Lo scorrimento della pagina resta quello di prima.
  await expect(page.locator('main.all-list')).toHaveJSProperty('scrollTop', 0);
  await button(page, 'Chiudi').click();
  await button(page, 'Tutti gli allenamenti').click();
  for (const chip of chips) await expect(chip).toBeInViewport({ ratio: 1 });
});

test('REQ-SUG-01 / REQ-UI-02: un tocco doppio nel pannello non avvia', async ({
  page,
  hasTouch,
}) => {
  await page.clock.install({ time: new Date('2026-03-01T09:00:00Z') });
  await page.goto('./');
  // Il punto della voce, che dopo la chiusura sta sopra "Inizia".
  const start = (await button(page, 'Inizia').boundingBox())!;
  const [x, y] = [start.x + start.width / 2, start.y + start.height / 2];
  const tap = () => (hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  await page.clock.pauseAt(new Date('2026-03-01T09:01:00Z'));
  await word(page).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Core' }).click();
  // L'evento `close` arriva al fotogramma successivo, in tempo vero.
  await page.waitForTimeout(100);
  await tap();
  await page.clock.fastForward(400);
  await tap();
  await expect(page.locator('main.level-home')).toBeVisible();
  await page.clock.fastForward(100);
  await tap();
  await expect(page.locator('main.run')).toBeVisible();
});

test('REQ-HOME-05: il livello si misura sullo schermo anche se il contenuto è più alto', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 360 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const content = await page
    .locator('.l-empty .home-page')
    .evaluate((el) => [el.scrollHeight, el.clientHeight]);
  expect(content[0]).toBeGreaterThan(content[1]!);
  for (const layer of ['.level > .l-empty', '.level > .l-full']) {
    expect((await page.locator(layer).boundingBox())!.height).toBe(360);
  }
});

/** Figura più bassa e pulsanti fuori posto, con ogni categoria e ogni scelta di minuti. */
function figureAndButtons(page: Page) {
  return page.evaluate(async () => {
    const q = (selector: string) => document.querySelector<HTMLElement>(`.l-empty ${selector}`)!;
    // Un giro di eventi: React ridisegna prima della misura.
    const settle = () => new Promise((done) => setTimeout(done));
    let figure = Infinity;
    const bad = new Set<string>();
    const names = new Set<string>();
    for (let category = 0; category < 7; category++) {
      q('.home-word').click();
      document.querySelectorAll<HTMLElement>('.sheet .level-chip')[category]!.click();
      for (const key of ['less', 'less', 'less', 'less', 'more', 'more', 'more', 'more']) {
        q(`[data-key=${key}]`).click();
        await settle();
        figure = Math.min(figure, q('.home-stage svg').getBoundingClientRect().height);
        names.add(q('h2').textContent!);
        for (const button of document.querySelectorAll<HTMLElement>('.level > .l-empty button')) {
          const r = button.getBoundingClientRect();
          const inside = r.left >= 0 && r.top >= 0 && r.right <= innerWidth;
          if (!inside || r.bottom > innerHeight || r.width < 48 || r.height < 48)
            bad.add(button.dataset['key']!);
        }
      }
    }
    return { figure, bad: [...bad], names: names.size };
  });
}

for (const [width, height, least] of [
  [320, 568, 72],
  [360, 560, 72],
  // Come prima di T-917: l'aspetto non peggiora.
  [360, 640, 59],
  [390, 780, 160],
  [560, 320, 72],
  [640, 300, 72],
  [640, 360, 72],
  [800, 1280, 600],
  [915, 412, 72],
  [1920, 1080, 400],
] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`REQ-HOME-05 / REQ-UI-02 / REQ-NFR-05: figura e pulsanti a ${width}x${height}, ${theme}`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== 'Desktop Chrome', 'dimensioni impostate dal test');
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto('./');
      await page.locator('.l-empty .home-start').waitFor();
      await page.evaluate(() => document.fonts.ready);
      const result = await figureAndButtons(page);
      info.annotations.push({ type: 'figura', description: result.figure.toFixed(1) });
      expect(result.figure).toBeGreaterThanOrEqual(least);
      expect(result.bad).toEqual([]);
      expect(result.names).toBeGreaterThanOrEqual(10);
      // La riduzione vale solo in verticale sotto i 640 px: qui il numero è quello di prima.
      if (width === 360 && height === 640)
        await expect(minutes(page)).toHaveCSS('font-size', '179.2px');
      if (width === 640 && height === 360)
        await expect(minutes(page)).toHaveCSS('margin-top', '8px');
      // In orizzontale il numero si riduce solo quanto serve.
      if (width === 640 && height === 300)
        await expect(minutes(page)).toHaveCSS('font-size', '90px');
      if (width === 915) await expect(minutes(page)).toHaveCSS('font-size', '157px');
      if (height > 600) return;
      // I nomi di `LONGEST` partono da 20 minuti.
      await page.reload();
      await checkLongest(page);
    });
  }
}

test.describe('due dita', () => {
  test.skip(({ hasTouch }) => !hasTouch, 'serve lo schermo tattile');

  /** Due tocchi veri del browser. Il primo parte da "Inizia" e può trascinare prima. */
  async function pinch(page: Page, drag: number) {
    const start = (await button(page, 'Inizia').boundingBox())!;
    const [x, y] = [start.x + start.width / 2, start.y + start.height / 2];
    const cdp = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: number[][]) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([px, py, id]) => ({ x: px!, y: py!, id: id! })),
      });
    const first = [x, y - drag, 0];
    const second = [x, y - drag - 120, 1];
    await send('touchStart', [x, y, 0]);
    if (drag) {
      for (let i = 1; i <= 6; i++) await send('touchMove', [x, y - (drag * i) / 6, 0]);
      await expect(minutes(page)).not.toHaveText('20');
    }
    await send('touchStart', first, second);
    for (let i = 1; i <= 8; i++) {
      await send('touchMove', [x, first[1]! + i * 8, 0], [x, second[1]! - i * 12, 1]);
    }
    await send('touchEnd');
    await cdp.detach();
  }

  for (const [name, drag] of [
    ['da fermo', 0],
    ['dopo aver trascinato i minuti', 120],
  ] as const) {
    test(`REQ-HOME-05 / REQ-NFR-05: due dita ${name}: ingrandisce, minuti e Home restano`, async ({
      page,
    }) => {
      await page.goto('./');
      await button(page, 'Inizia').waitFor();
      await pinch(page, drag);
      await expect.poll(() => page.evaluate(() => visualViewport!.scale)).toBeGreaterThan(1.2);
      await expect(minutes(page)).toHaveText('20');
      // Il clic fantasma, se arrivasse, arriverebbe subito.
      await page.waitForTimeout(400);
      await expect(page.locator('main.level-home')).toBeVisible();
      await expect(minutes(page)).toHaveText('20');
      expect(await entry(page)).toBe('home');
    });
  }
});
