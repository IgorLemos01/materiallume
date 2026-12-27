import { defineConfig } from '@playwright/test';

// Tela do professor em modo memória (LUME_E2E=1): sem banco, sem Supabase.
const portaBase = Number(process.env.LUME_PORTA_BASE ?? 38100);
const porta = portaBase + 52;
export default defineConfig({
  timeout: 120_000, testDir: '.', testMatch: 'indicadores.spec.ts', workers: 1, reporter: 'list',
  use: { baseURL: `http://127.0.0.1:${porta}`, headless: true },
  webServer: {
    command: `LUME_E2E=1 pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`,
    timeout: 120_000, cwd: process.cwd(), url: `http://127.0.0.1:${porta}`, reuseExistingServer: false,
    env: { LUME_E2E: '1' },
  },
});
