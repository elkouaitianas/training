import { expect, test } from '@playwright/test';

test("REQ-NFR-04: l'app si apre", async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Home Workout' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Inizia' })).toBeVisible();
  await page.getByRole('button', { name: 'Tutti gli allenamenti' }).click();
  await expect(page.locator('.all-row')).toHaveCount(12);
});
