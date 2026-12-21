import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.E2E_PORT || 4179);
const distDir = process.env.E2E_DIST_DIR || 'dist-e2e';
const baseURL = `http://127.0.0.1:${port}`;

// When invoked via ./scripts/test-e2e, the production bundle is already built into
// an isolated temp dir (E2E_DIST_DIR). Direct `npx playwright test` builds into
// dist-e2e with synthetic .invalid settings first so no live backend is ever used.
const previewCommand = process.env.E2E_DIST_DIR
  ? `npx --no-install vite preview --outDir "${distDir}" --host 127.0.0.1 --port ${port} --strictPort`
  : `VITE_API_URL=https://api.e2e.invalid VITE_GOOGLE_CLIENT_ID=e2e.apps.googleusercontent.com npx --no-install vite build --outDir "${distDir}" --emptyOutDir && npx --no-install vite preview --outDir "${distDir}" --host 127.0.0.1 --port ${port} --strictPort`;

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]]
    : [['list']],
  outputDir: 'test-results',
  use: {
    baseURL,
    viewport: { width: 1280, height: 800 },
    locale: 'en-US',
    timezoneId: 'UTC',
    reducedMotion: 'reduce',
    colorScheme: 'light',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        locale: 'en-US',
        timezoneId: 'UTC',
        reducedMotion: 'reduce',
        colorScheme: 'light',
      },
    },
  ],
  webServer: {
    command: previewCommand,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
