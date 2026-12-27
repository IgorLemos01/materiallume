import { defineConfig } from '@playwright/test';
const port = Number(process.env.LUME_PORTA_BASE ?? 38164);
const url = `http://127.0.0.1:${port}`;
export default defineConfig({ timeout: 120000, testDir: '.', testMatch: 'fluxo.spec.ts', workers: 1,
  use: { baseURL: url, headless: true },
  webServer: { command: `LUME_E2E=1 pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${port}`, cwd: process.cwd(), url, timeout: 60000, reuseExistingServer: false },
});
