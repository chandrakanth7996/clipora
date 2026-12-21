import { expect, test } from '@playwright/test';
import { clipDurations, importVideo } from './helpers';

test('dragging a clip edge trims it', async ({ page }) => {
  await page.goto('/');
  await importVideo(page);

  const before = (await clipDurations(page))[0];
  const clip = page.locator('[data-clip-id]').first();
  const box = await clip.boundingBox();
  if (!box) throw new Error('clip has no box');

  await page.mouse.move(box.x + box.width - 3, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 90, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();

  await expect
    .poll(async () => (await clipDurations(page))[0])
    .toBeLessThan(before - 0.2);
});

test('splitting adds a clip and undo takes it away', async ({ page }) => {
  await page.goto('/');
  await importVideo(page);

  const ruler = page.locator('[data-testid="timeline-ruler"]');
  const rulerBox = await ruler.boundingBox();
  if (!rulerBox) throw new Error('ruler has no box');
  await page.mouse.click(rulerBox.x + rulerBox.width * 0.5, rulerBox.y + rulerBox.height / 2);

  await page.getByRole('button', { name: 'Split at playhead' }).click();
  await expect(page.locator('[data-clip-id]')).toHaveCount(2);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('[data-clip-id]')).toHaveCount(1);

  await page.getByRole('button', { name: 'Redo' }).click();
  await expect(page.locator('[data-clip-id]')).toHaveCount(2);
});

test('deleting the selected clip leaves the timeline empty', async ({ page }) => {
  await page.goto('/');
  await importVideo(page);

  await page.getByRole('button', { name: 'Delete clip' }).click();
  await expect(page.locator('[data-clip-id]')).toHaveCount(0);
  await expect(page.getByText('Import a video to place a clip here.')).toBeVisible();
});
