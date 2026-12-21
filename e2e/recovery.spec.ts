import { expect, test } from '@playwright/test';
import { importVideo } from './helpers';

test('a saved project is offered back after a reload', async ({ page }) => {
  await page.goto('/');
  await importVideo(page);

  // the autosave debounce is 1.2 s
  await expect(page.getByTestId('save-status')).toHaveText('Saved', { timeout: 15_000 });

  await page.reload();

  await expect(page.getByText('Pick up where you left off')).toBeVisible();
  await expect(page.locator('[data-clip-id]')).toHaveCount(0);

  await page.getByRole('button', { name: 'Restore' }).click();
  await expect(page.locator('[data-clip-id]')).toHaveCount(1);
});

test('starting fresh discards the saved project', async ({ page }) => {
  await page.goto('/');
  await importVideo(page);
  await expect(page.getByTestId('save-status')).toHaveText('Saved', { timeout: 15_000 });

  await page.reload();
  await page.getByRole('button', { name: 'Start fresh' }).click();

  // the banner stays until the stored record is actually deleted
  await expect(page.getByText('Pick up where you left off')).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('Pick up where you left off')).toHaveCount(0);
  await expect(page.locator('[data-clip-id]')).toHaveCount(0);
});
