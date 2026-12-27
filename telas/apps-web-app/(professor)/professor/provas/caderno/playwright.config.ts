import { defineConfig } from '@playwright/test';
const porta = Number(process.env.LUME_PORTA_BASE ?? 38100) + 93;
export default defineConfig({
  testDir: '.', expect: { timeout: 20_000 }, testMatch: '*.spec.ts', workers: 1, timeout: 120000,
  use: { baseURL: `http://127.0.0.1:${porta}`, headless: true },
  webServer: {
    cwd: process.cwd(),
    command: `pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`,
    url: `http://127.0.0.1:${porta}`, timeout: 120000,
    env: { LUME_E2E: '1', NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_ANON_KEY: '' },
  },
});
