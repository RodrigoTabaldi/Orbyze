import { defineConfig, devices } from '@playwright/test';
const bin = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
export default defineConfig({
  testDir: './e2e',
  testMatch: /insights\.spec\.ts/,
  timeout: 45_000,
  workers: 1,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:3092', ...devices['Desktop Chrome'] },
  webServer: [
    {
      command: 'node e2e/insights-test-api.mjs',
      port: 3091,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: `${bin} exec next dev --hostname 127.0.0.1 --port 3092`,
      url: 'http://127.0.0.1:3092/insights',
      reuseExistingServer: false,
      timeout: 90_000,
      env: {
        ...process.env,
        API_INTERNAL_URL: 'http://127.0.0.1:3091',
        NEXT_DIST_DIR: '.next-insights-test',
      },
    },
  ],
});
