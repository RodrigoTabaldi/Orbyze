import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const rootDir = __dirname;
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3265';

export default defineConfig({
  testDir: path.join(rootDir, 'e2e'),
  testMatch: /search-and-home\.spec\.ts/,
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
});
