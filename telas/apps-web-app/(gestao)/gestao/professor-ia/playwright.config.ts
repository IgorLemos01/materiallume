import { defineConfig } from '@playwright/test';
const porta = Number(process.env.LUME_PORTA_BASE ?? 38125);
const url = `http://127.0.0.1:${porta}`;
export default defineConfig({ timeout: 120_000, testDir: '.', testMatch: 'fluxo.spec.ts', workers: 1,
  use: { baseURL: url, headless: true },
  webServer: { command: `LUME_E2E=1 pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`, cwd: process.cwd(), url: url, timeout: 60000, reuseExistingServer: false },
});
