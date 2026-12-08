import { defineConfig, devices } from '@playwright/test';

// Web ports can be moved when another project holds 3000/3001: E2E_WEB_PORT / E2E_PUBLIC_PORT.
const webPort = process.env.E2E_WEB_PORT || '3000';
const publicPort = process.env.E2E_PUBLIC_PORT || '3001';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /.*\.e2e\.spec\.ts$/,
  timeout: 60 * 1000,
  expect: {
    timeout: 10 * 1000,
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${webPort}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: [
    {
      // The whole stack, as `pnpm dev` runs it. Features that are off for the first release are
      // switched on here so their journeys are still tested (production ignores this setting).
      command: 'node scripts/dev.mjs',
      url: `http://localhost:${webPort}/login`,
      timeout: 400 * 1000,
      reuseExistingServer: !process.env.CI,
      env: {
        WEB_APP_PORT: webPort,
        WEB_PUBLIC_PORT: publicPort,
        FEATURE_FLAGS_OVERRIDE: 'all',
        MONGO_FRESH: 'true',
        MONGOMS_VERSION: process.env.MONGOMS_VERSION || '7.0.14',
      },
    },
    {
      command: 'pnpm --filter @onebridge/admin-console run dev',
      // The admin console has basePath "/ops".
      url: 'http://localhost:3004/ops',
      timeout: 120 * 1000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
