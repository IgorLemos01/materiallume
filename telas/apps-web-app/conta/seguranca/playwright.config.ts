import { defineConfig } from '@playwright/test';

const portaBase = Number(process.env.LUME_PORTA_BASE ?? 38100);
const porta = portaBase + 32;
export default defineConfig({
  testDir: '.', testMatch: 'fluxo.spec.ts', workers: 1,
  use: { baseURL: `http://127.0.0.1:${porta}`, browserName: 'chromium', headless: true },
  webServer: {
    command: `pnpm exec next start --hostname 127.0.0.1 --port ${porta}`, cwd: process.cwd(),
    url: `http://127.0.0.1:${porta}`, reuseExistingServer: false,
    env: { LUME_E2E: '1', NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${portaBase + 33}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'chave-publica-ficticia' },
  },
});
