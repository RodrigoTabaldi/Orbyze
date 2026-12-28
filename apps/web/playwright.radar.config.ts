import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const rootDir = __dirname;
const webPort = Number(process.env.PLAYWRIGHT_RADAR_WEB_PORT ?? 3057);
const apiPort = Number(process.env.RADAR_TEST_API_PORT ?? 3056);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${webPort}`;
const apiURL = process.env.API_INTERNAL_URL ?? `http://127.0.0.1:${apiPort}`;

export default defineConfig({
  testDir: path.join(rootDir, 'e2e'),
  testMatch: /radar\.spec\.ts/,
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
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : [
        {
          command: 'node e2e/radar-test-api.mjs',
          cwd: rootDir,
          url: `${apiURL}/api/v1/articles`,
          reuseExistingServer: false,
          timeout: 30_000,
          env: {
            ...process.env,
            RADAR_TEST_API_PORT: String(apiPort),
          },
        },
        {
          command: `${process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'} exec next dev --hostname 127.0.0.1 --port ${webPort}`,
          cwd: rootDir,
          url: `${baseURL}/`,
          reuseExistingServer: false,
          timeout: 90_000,
          env: {
            ...process.env,
            NODE_ENV: 'development',
            API_INTERNAL_URL: apiURL,
            ORBYZE_SHOW_DEV_DIAGNOSTICS: 'true',
          },
        },
      ],
});
