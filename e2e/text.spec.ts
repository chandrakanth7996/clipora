import { expect, test } from '@playwright/test';
import { importVideo } from './helpers';

test('adding text draws it on the canvas and lists it on the timeline', async ({ page }) => {
  await page.goto('/');
  await importVideo(page);

  await page.getByRole('button', { name: '+ Text' }).click();

  await expect(page.locator('[data-overlay-id]')).toHaveCount(1);
  await expect(page.getByLabel('Text content')).toHaveValue('Your text');

  const painted = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="text-canvas"]');
    if (!canvas) return -1;
    const context = canvas.getContext('2d');
    if (!context) return -1;
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let opaque = 0;
    for (let index = 3; index < data.length; index += 4) {
      if (data[index] > 20) opaque += 1;
    }
    return opaque;
  });

  expect(painted).toBeGreaterThan(200);
});
