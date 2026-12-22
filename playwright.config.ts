import { defineConfig, devices } from '@playwright/test';

// Se il browser preinstallato non viene trovato, impostare PW_CHROMIUM_PATH
// (es. /opt/pw-browsers/chromium) come ripiego.
const executablePath = process.env['PW_CHROMIUM_PATH'];
const launchOptions = executablePath ? { executablePath } : {};

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  reporter: 'list',
  // Immagini di riferimento (TD-03). Senza suffisso di piattaforma: la CI usa la stessa
  // distribuzione e la stessa versione di Playwright.
  snapshotPathTemplate: '{testDir}/visual/__screenshots__/{arg}{ext}',
  expect: { toHaveScreenshot: { threshold: 0.02, maxDiffPixels: 40, scale: 'css' } },
  use: {
    baseURL: 'http://localhost:4173/training/',
    trace: 'off',
    video: 'off',
    launchOptions,
  },
  projects: [
    { name: 'Pixel 7', use: { ...devices['Pixel 7'] } },
    { name: 'Pixel 7 orizzontale', use: { ...devices['Pixel 7 landscape'] } },
    { name: 'Desktop Chrome', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/training/',
    reuseExistingServer: !process.env['CI'],
    timeout: 120_000,
  },
});
