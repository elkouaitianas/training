/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';
import { createServer, type Plugin, type ViteDevServer } from 'vite';

const sizes = [
  [360, 640],
  [640, 360],
  [800, 1280],
  [1920, 1080],
] as const;

test("REQ-HOME-01: all'apertura c'è subito la home, senza schermate intermedie", async ({
  page,
}) => {
  await page.goto('./');
  await expect(page.locator('.card')).toHaveCount(12);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('REQ-HOME-02 / REQ-HOME-03: i filtri sui 12 workout veri', async ({ page }) => {
  await page.goto('./');
  const names = page.locator('.card .card-name');
  const category = page.getByRole('combobox', { name: 'Filtra per categoria' });
  const duration = page.getByRole('combobox', { name: 'Filtra per durata' });

  for (const [value, expected] of [
    ['full-body', ['Corpo intero rapido', 'Corpo intero completo']],
    ['parte-alta', ['Braccia e spalle base', 'Parte alta forza']],
    ['parte-bassa', ['Gambe base', 'Gambe di fuoco']],
    ['core', ['Core breve', 'Core avanzato']],
    ['cardio', ['Cardio base', 'Cardio HIIT']],
    ['mobilita', ['Risveglio mobilità', 'Allungamento completo']],
  ] as const) {
    await category.selectOption(value);
    await expect(names).toHaveText([...expected]);
  }

  await category.selectOption('all');
  await duration.selectOption('short');
  await expect(names).toHaveText([
    'Corpo intero rapido',
    'Braccia e spalle base',
    'Gambe base',
    'Core breve',
    'Cardio base',
    'Risveglio mobilità',
  ]);
  await duration.selectOption('long');
  await expect(names).toHaveText([
    'Corpo intero completo',
    'Parte alta forza',
    'Gambe di fuoco',
    'Core avanzato',
    'Cardio HIIT',
    'Allungamento completo',
  ]);
  await category.selectOption('core');
  await expect(names).toHaveText(['Core avanzato']);
});

test('REQ-HOME-06: il tasto Indietro del telefono torna alla home', async ({ page }) => {
  await page.goto('./');
  for (const name of ['Storico', 'Impostazioni']) {
    await page.getByRole('button', { name }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    const back = await page.getByRole('button', { name: 'Indietro' }).boundingBox();
    expect(Math.min(back!.width, back!.height)).toBeGreaterThanOrEqual(48);
    await page.goBack();
    await expect(page.getByRole('button', { name })).toBeVisible();
  }
});

// Misure con dati fissi: un server Vite monta l'app con un catalogo di prova.
const exercise = (...muscles: string[]) => ({ muscles, secondsPerRep: 2.5 });
const catalog = {
  squat: exercise('Gambe', 'Glutei'),
  push: exercise('Petto', 'Spalle', 'Tricipiti'),
  plank: exercise('Core'),
};
const workout = (
  id: string,
  name: string,
  categories: string[],
  level: string,
  description: string,
  rounds: number,
) => ({
  id,
  name,
  description,
  categories,
  level,
  equipment: 'tappetino',
  countdownSec: 3,
  transitionSec: 5,
  blocks: [
    {
      rounds,
      steps: [
        { kind: 'reps', exerciseId: 'squat', reps: 12 },
        { kind: 'reps', exerciseId: 'push', reps: 8 },
        { kind: 'time', exerciseId: 'plank', seconds: 30 },
      ],
      restBetweenStepsSec: 0,
      restBetweenRoundsSec: 30,
    },
  ],
});
const workouts = [
  workout(
    'w1',
    'Corpo intero rapido',
    ['full-body'],
    'principiante',
    'Tutto il corpo in poco tempo',
    6,
  ),
  workout('w2', 'Braccia e spalle base', ['parte-alta'], 'principiante', 'Spinta e postura', 7),
  workout('w3', 'Allungamento completo', ['mobilita'], 'intermedio', 'Allungamento calmo', 13),
];

function harness(): Plugin {
  const html = `<!doctype html><html lang="it"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body><div id="root"></div>
<script type="module" src="/@id/__x00__harness"></script></body></html>`;
  return {
    name: 'home-harness',
    resolveId: (id) => (id.endsWith('__x00__harness') || id === '\0harness' ? '\0harness' : null),
    load: (id) =>
      id === '\0harness'
        ? `import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '/src/app/App.tsx';
import { CATALOG } from '/src/content/index.ts';
import '/src/ui/theme/fonts.css';
import '/src/ui/theme/tokens.css';
// "Prima della partenza" vuole un esercizio completo: i dati di prova si appoggiano a uno vero.
const data = ${JSON.stringify({ workouts, catalog })};
for (const [id, e] of Object.entries(data.catalog))
  data.catalog[id] = { ...CATALOG.exercises.squat, name: id, ...e, id };
createRoot(document.getElementById('root')).render(createElement(App, data));`
        : null,
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.endsWith('/__home')) return next();
        void server.transformIndexHtml(req.url, html).then((page) => {
          res.setHeader('content-type', 'text/html');
          res.end(page);
        });
      });
    },
  };
}

/** Elementi visibili della home: nessuno deve uscire, tagliarsi o coprirne un altro. */
function boxes(page: Page) {
  return page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        '.ask-title, .icon-button, .quick button, .pick, .go select, .start, .jump, .filters select, .card .card-name, .card-minutes, .card svg, .line',
      ),
    ].map((el) => {
      const { left, top, right, bottom, width, height } = el.getBoundingClientRect();
      let cut = el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0;
      if (el instanceof HTMLSelectElement) {
        // Il testo di un select non dà scrollWidth: si misura, con lo spazio per la freccia.
        const style = getComputedStyle(el);
        const context = document.createElement('canvas').getContext('2d')!;
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        context.letterSpacing = style.letterSpacing;
        const text = context.measureText(el.selectedOptions[0]!.text).width;
        cut = text > el.clientWidth - parseFloat(style.paddingLeft) * 2 - 16;
      }
      return {
        name: `${el.className.toString() || el.tagName} ${el.textContent!.slice(0, 30)}`,
        control: el.tagName === 'BUTTON' || el.tagName === 'SELECT',
        ask: el.closest('.ask') !== null,
        cut,
        left,
        top,
        right,
        bottom,
        width,
        height,
      };
    }),
  );
}

test.describe('home con dati di prova', () => {
  // Le dimensioni sono fissate dal test: basta un progetto, con un solo server.
  test.skip(({ isMobile }) => isMobile, 'dimensioni impostate dal test');
  test.describe.configure({ mode: 'serial' });

  let server: ViteDevServer;
  let url: string;
  test.beforeAll(async () => {
    server = await createServer({
      plugins: [harness()],
      logLevel: 'error',
      optimizeDeps: { include: ['react', 'react-dom/client', 'react/jsx-dev-runtime'] },
    });
    await server.listen();
    url = `${server.resolvedUrls!.local[0]}__home`;
  });
  test.afterAll(async () => {
    await server.close();
  });

  for (const [width, height, selector] of [
    [360, 640, '.home'],
    [640, 360, '.home-col:not(.ask)'],
  ] as const) {
    test(`REQ-HOME-01: Indietro ritrova l'elenco dov'era, ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(url);
      const list = page.locator(selector);
      await page.locator('.card').last().scrollIntoViewIfNeeded();
      const top = await list.evaluate((el) => el.scrollTop);
      expect(top).toBeGreaterThan(0);
      await page.locator('.card').last().click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Allungamento completo');
      await page.goBack();
      await expect(list).toHaveJSProperty('scrollTop', top);
    });
  }

  for (const theme of ['dark', 'light'] as const) {
    for (const [width, height] of sizes) {
      const id = `home-${theme}-${width}x${height}`;
      test(`REQ-HOME-01 / REQ-HOME-04 / REQ-HOME-05 / REQ-HOME-06: ${id}`, async ({
        page,
      }, info) => {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ colorScheme: theme });
        await page.goto(url);
        await expect(page.locator('.card')).toHaveCount(3);
        await page.evaluate(() => document.fonts.ready);
        const path = info.outputPath(`${id}.png`);
        await page.screenshot({ path });
        await info.attach(id, { path, contentType: 'image/png' });

        const all = await boxes(page);
        // 1 titolo, 2 icone, 5 minuti, proposta, categoria, Inizia, freccia, 2 filtri,
        // 3 schede con 6 parti.
        expect(all).toHaveLength(32);
        for (const [i, a] of all.entries()) {
          expect(a.width, a.name).toBeGreaterThan(0);
          expect(a.left, `${a.name} a sinistra`).toBeGreaterThanOrEqual(0);
          expect(a.right, `${a.name} a destra`).toBeLessThanOrEqual(width);
          expect(a.cut, `${a.name} tagliato`).toBe(false);
          if (a.control) {
            expect(Math.min(a.width, a.height), a.name).toBeGreaterThanOrEqual(48);
          }
          // "Ho X minuti" si vede tutto senza scorrere (REQ-HOME-05).
          if (a.ask) expect(a.bottom, `${a.name} in basso`).toBeLessThanOrEqual(height);
          for (const b of all.slice(i + 1)) {
            const overlap =
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
            expect(overlap, `${a.name} sopra ${b.name}`).toBe(false);
          }
        }
        // L'elenco inizia già nella prima schermata (REQ-HOME-01).
        const jump = (await page.locator('.jump').boundingBox())!;
        expect(jump.y + jump.height).toBeLessThanOrEqual(height);

        // La freccia porta ai filtri; l'ultima scheda si raggiunge scorrendo.
        await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
        await page.locator('.card').last().scrollIntoViewIfNeeded();
        await expect(page.locator('.card').last()).toBeInViewport({ ratio: 1 });

        // Inizia usa il colore del lavoro.
        const colors = await page.locator('.start').evaluate((el) => {
          const probe = document.createElement('span');
          document.body.append(probe);
          probe.style.color = 'var(--work)';
          return [getComputedStyle(el).backgroundColor, getComputedStyle(probe).color];
        });
        expect(colors[0]).toBe(colors[1]);
      });
    }
  }
});
