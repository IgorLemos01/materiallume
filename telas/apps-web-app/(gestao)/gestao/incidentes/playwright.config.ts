import { defineConfig } from '@playwright/test';

const portaBase = Number(process.env.LUME_PORTA_BASE ?? 38100);
const porta = portaBase + 29;
export default defineConfig({
  timeout: 120_000, testDir: '.', testMatch: '*.spec.ts', workers: 1, reporter: 'list',
  use: { baseURL: `http://127.0.0.1:${porta}`, headless: true },
  webServer: { command: `LUME_E2E=1 LUME_INCIDENTES_E2E=1 NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`, cwd: process.cwd(), url: `http://127.0.0.1:${porta}`, timeout: 120_000, reuseExistingServer: false },
});
