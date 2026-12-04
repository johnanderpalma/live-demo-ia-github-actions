import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    // Trailing slash matters: tests use relative URLs (./#/5) resolved against the GitHub Pages base path.
    baseURL: 'http://localhost:4321/live-demo-ia-github-actions/',
    viewport: { width: 1920, height: 1080 },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } } }],
  webServer: {
    command: 'npm run preview',
    url: 'http://localhost:4321/live-demo-ia-github-actions/',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});

