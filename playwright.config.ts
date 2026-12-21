import { defineConfig, devices } from '@playwright/test';

/**
 * Set CLIPORA_CHROMIUM to use a browser you already have instead of the one
 * Playwright downloads, e.g. CLIPORA_CHROMIUM=/usr/bin/chromium npm run test:e2e
 */
const executablePath = process.env.CLIPORA_CHROMIUM || undefined;

export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    launchOptions: {
      executablePath,
      args: ['--autoplay-policy=no-user-gesture-required'],
    },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort --host 127.0.0.1 --bypass-lock',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
