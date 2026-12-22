/// <reference lib="dom" />
import { expect, test, type Page } from '@playwright/test';

// Token del documento (level.css).
const palette = {
  dark: {
    bg: '#0a1230',
    ink: '#e8edff',
    far: '#4c5d9c',
    hot: '#ffd23f',
    act: '#e8edff',
    on: '#0a1230',
  },
  light: {
    bg: '#dfe7fb',
    ink: '#0d1b4c',
    far: '#97a6d6',
    hot: '#c43e00',
    act: '#0d1b4c',
    on: '#dfe7fb',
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
      probe.style.color = 'var(--l-' + name + ')';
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

test('REQ-DATA-01: carica Schibsted Grotesk dalla build locale', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'font') requests.push(request.url());
  });
  await page.goto('./');
  for (const text of [
    page.getByRole('heading', { name: 'Home Workout' }),
    page.locator('main .l-empty'),
  ]) {
    await expect(text).toHaveCSS('font-family', /^"Schibsted Grotesk"/);
  }
  const fonts = await page.evaluate(async () => {
    const loaded = await document.fonts.load('900 32px "Schibsted Grotesk"', '123');
    return loaded.map((face) => [face.status, face.weight]);
  });
  expect(fonts).toEqual([['loaded', '400 900']]);
  expect(requests).toEqual([new URL('/training/fonts/SchibstedGrotesk.woff2', page.url()).href]);
});
