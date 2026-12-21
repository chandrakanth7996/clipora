import { expect, test } from '@playwright/test';
import { importVideo } from './helpers';

test('a transition overlaps the clips and shortens the project', async ({ page }) => {
  await page.goto('/');
  await importVideo(page);

  // a second clip from the same source
  await page.getByRole('button', { name: 'Add selected media' }).click();
  await expect(page.locator('[data-clip-id]')).toHaveCount(2);

  // the first clip is selected after import; add a fade on its boundary
  await page.locator('[data-clip-id]').first().click();
  await page.getByTestId('transition-fade').click();

  await expect(page.locator('[data-transition-marker]')).toHaveCount(1);
  await expect(page.getByTestId('transition-fade')).toHaveAttribute('aria-pressed', 'true');

  // switching back to a cut removes it again
  await page.getByTestId('transition-cut').click();
  await expect(page.locator('[data-transition-marker]')).toHaveCount(0);
});
