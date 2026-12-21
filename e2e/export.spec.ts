import { expect, test } from '@playwright/test';
import { importVideo } from './helpers';

test('exporting produces a downloadable MP4', async ({ page }) => {
  test.setTimeout(180_000);

  await page.goto('/');
  await importVideo(page);

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();

  await dialog.getByRole('button', { name: '720p' }).click();
  await dialog.getByRole('button', { name: /Export MP4/ }).click();

  const download = dialog.locator('a[download]');
  await expect(download).toBeVisible({ timeout: 150_000 });
  await expect(download).toHaveAttribute('download', /\.mp4$/);

  const href = await download.getAttribute('href');
  expect(href).toMatch(/^blob:/);
});
