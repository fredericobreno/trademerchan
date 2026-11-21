import { defineConfig, devices } from '@playwright/test';

/**
 * E2E against the API on the test database (port 3100) and a Vite dev server
 * (port 5180). Tenants are reached on <subdomain>.localhost.
 */
const API_PORT = 3100;
const WEB_PORT = 5180;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  globalSetup: './e2e/support/global-setup.ts',
  use: {
    baseURL: `http://aurora.localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
      grep: /@mobile/,
    },
  ],
  webServer: [
    {
      command: `pnpm --filter api build && PORT=${API_PORT} APP_URL_TEMPLATE=http://{subdomain}.localhost:${WEB_PORT} pnpm --filter api start:test`,
      url: `http://localhost:${API_PORT}/graphql?query=%7Bhealth%7D`,
      reuseExistingServer: false,
      timeout: 120_000,
      // GET is blocked by CSRF prevention, but any HTTP answer means "up".
      ignoreHTTPSErrors: true,
    },
    {
      command: `API_URL=http://localhost:${API_PORT} pnpm exec vite --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
