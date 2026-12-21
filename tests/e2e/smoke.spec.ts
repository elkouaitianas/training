import { expect, test } from '@playwright/test';

test("REQ-NFR-04: l'app si apre", async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Home Workout' })).toBeVisible();
  await expect(page.getByText('In costruzione')).toBeVisible();
});
