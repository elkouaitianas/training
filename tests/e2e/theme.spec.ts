/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

const palette = {
  dark: {
    bg: '#2b2140',
    band: '#382b52',
    ink: '#f3eff8',
    muted: '#cdc4dc',
    work: '#7fd8be',
    prep: '#ffb38a',
    rest: '#b9a7ff',
    onaccent: '#2b2140',
  },
  light: {
    bg: '#f6f4fa',
    band: '#e7e1f1',
    ink: '#2b2140',
    muted: '#4b4059',
    work: '#08624c',
    prep: '#97391a',
    rest: '#5236c8',
    onaccent: '#ffffff',
  },
};

// Leggi i colori dopo la cascata. La proprietà personalizzata da sola conserva light-dark().
async function checkTheme(page: Page, theme: keyof typeof palette) {
  const root = page.locator('html');
  await expect(root).toHaveCSS('color-scheme', theme);
  const expected = palette[theme];
  const colors = await page.evaluate((names) => {
    const probe = document.createElement('span');
    document.body.append(probe);
    const values = names.map((name) => {
      probe.style.color = 'var(--' + name + ')';
      return getComputedStyle(probe).color;
    });
    probe.remove();
    const style = getComputedStyle(document.documentElement);
    return [style.backgroundColor, style.color, ...values];
  }, Object.keys(expected));
  const rgb = (hex: string) =>
    'rgb(' + [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ') + ')';
  expect(colors).toEqual([expected.bg, expected.ink, ...Object.values(expected)].map(rgb));
}

test('REQ-UI-01 / REQ-RUN-02: segue il sistema e rispetta la scelta esplicita', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./');
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'auto');
  await checkTheme(page, 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await checkTheme(page, 'light');

  await expect(page.getByRole('button', { name: 'Inizia' })).toBeVisible();
  // Le impostazioni arriveranno in T-504. Applica lo stesso attributo della funzione.
  for (const choice of ['dark', 'light'] as const) {
    await root.evaluate((el, theme) => el.setAttribute('data-theme', theme), choice);
    await checkTheme(page, choice);
    await page.emulateMedia({ colorScheme: choice });
    await page.emulateMedia({ colorScheme: choice === 'light' ? 'dark' : 'light' });
    await checkTheme(page, choice);
  }
  await root.evaluate((el) => el.setAttribute('data-theme', 'auto'));
  await checkTheme(page, 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await checkTheme(page, 'light');
});

test('REQ-DATA-01: carica Big Shoulders Display dalla build locale', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'font') requests.push(request.url());
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Home Workout' })).toHaveCSS(
    'font-family',
    /^"Big Shoulders Display", sans-serif$/,
  );
  const fonts = await page.evaluate(async () => {
    const loaded = await document.fonts.load('900 32px "Big Shoulders Display"', '123');
    return loaded.map((face) => [face.status, face.weight]);
  });
  expect(fonts).toEqual([['loaded', '100 900']]);
  // La Home usa il carattere di "Il livello" (D-068): anche questo viene dalla build.
  await expect(page.locator('main.l-empty, main .l-empty')).toHaveCSS(
    'font-family',
    /^"Schibsted Grotesk"/,
  );
  expect(requests.sort()).toEqual(
    ['BigShouldersDisplay', 'SchibstedGrotesk'].map(
      (font) => new URL(`/training/fonts/${font}.woff2`, page.url()).href,
    ),
  );
});
