import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const rootDir = __dirname;
const port = Number(process.env.PLAYWRIGHT_WEB_PORT ?? 3055);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: path.join(rootDir, 'e2e'),
  testMatch: /ui-navigation\.spec\.ts/,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    reducedMotion: 'no-preference',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: `${process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'} exec next dev --hostname 127.0.0.1 --port ${port}`,
        cwd: rootDir,
        url: `${baseURL}/`,
        reuseExistingServer: false,
        timeout: 90_000,
        env: {
          ...process.env,
          NODE_ENV: 'development',
          NEXT_DIST_DIR: '.next-e2e-ui',
          API_INTERNAL_URL: process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:3001',
          ORBYZE_SHOW_DEV_DIAGNOSTICS: 'true',
        },
      },
});
