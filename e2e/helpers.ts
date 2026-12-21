import { expect, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

export const FIXTURES = {
  video: join(here, 'fixtures/sample.webm'),
  audio: join(here, 'fixtures/tone.wav'),
};

export async function importVideo(page: Page): Promise<void> {
  await page.locator('input[type=file][accept*="video"]').setInputFiles(FIXTURES.video);
  await expect(page.locator('[data-clip-id]')).toHaveCount(1);
}

export async function clipDurations(page: Page): Promise<number[]> {
  return page.locator('[data-clip-id]').evaluateAll((nodes) =>
    nodes.map((node) => Number(node.getAttribute('data-duration'))),
  );
}
