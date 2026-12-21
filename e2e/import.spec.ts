import { expect, test } from '@playwright/test';
import { importVideo } from './helpers';

test('importing a video puts a clip on the timeline', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Nothing on the canvas')).toBeVisible();

  await importVideo(page);

  await expect(page.locator('[data-clip-id]')).toHaveCount(1);
  await expect(page.locator('[data-clip-id]').first()).toContainText('sample.webm');
  await expect(page.locator('[data-clip-id]').first()).toHaveAttribute('data-duration', /^4\./);
});

test('a file that is not a video is refused with a message', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type=file][accept*="video"]').setInputFiles({
    name: 'notes.mp4',
    mimeType: 'text/plain',
    buffer: Buffer.from('this is not a video'),
  });

  await expect(page.getByText(/could not be decoded|not a supported video/i)).toBeVisible();
  await expect(page.locator('[data-clip-id]')).toHaveCount(0);
});
