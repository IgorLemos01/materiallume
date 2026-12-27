import { defineConfig } from '@playwright/test';
const porta = Number(process.env.LUME_PORTA_BASE ?? 38236);
const url = `http://127.0.0.1:${porta}`;
export default defineConfig({ testDir: '.', testMatch: 'fluxo.spec.ts', timeout: 120000, workers: 1,
  use: { baseURL: url, headless: true },
  webServer: { command: `LUME_E2E=1 pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`, cwd: process.cwd(), url, timeout: 120000, reuseExistingServer: false },
});
