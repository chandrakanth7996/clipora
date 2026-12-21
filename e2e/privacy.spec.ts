import { expect, test } from '@playwright/test';
import { importVideo } from './helpers';

/**
 * The product's headline promise, as a test rather than a claim.
 *
 * Every request made during a full import-and-export cycle is recorded. Media
 * travels through blob: URLs inside the tab, so the only traffic allowed is the
 * app's own files from its own origin, and nothing may be a write.
 */
test('no media leaves the device during a full edit and export', async ({ page }) => {
  test.setTimeout(180_000);

  const requests: Array<{ url: string; method: string }> = [];
  page.on('request', (request) =>
    requests.push({ url: request.url(), method: request.method() }),
  );

  await page.goto('/');
  const origin = new URL(page.url()).origin;

  await importVideo(page);

  // edit: trim by dragging the clip edge
  const clip = page.locator('[data-clip-id]').first();
  const box = await clip.boundingBox();
  if (!box) throw new Error('clip has no box');
  await page.mouse.move(box.x + box.width - 3, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 60, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();

  // add text so the export exercises the overlay path too
  await page.getByRole('button', { name: '+ Text' }).click();

  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /Export MP4/ }).click();

  await expect(dialog.locator('a[download]')).toBeVisible({ timeout: 150_000 });

  const foreign = requests.filter(
    (request) =>
      !request.url.startsWith(origin) &&
      !request.url.startsWith('blob:') &&
      !request.url.startsWith('data:'),
  );
  const writes = requests.filter(
    (request) => request.method !== 'GET' && request.method !== 'OPTIONS',
  );

  expect(foreign, 'requests leaving the app origin').toEqual([]);
  expect(writes, 'non-GET requests').toEqual([]);
  expect(requests.length).toBeGreaterThan(0);
});
