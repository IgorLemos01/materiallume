import { defineConfig } from '@playwright/test';
const porta = Number(process.env.LUME_PORTA_BASE ?? 38100) + 75;
export default defineConfig({
  testDir: '.', testMatch: '*.spec.ts', workers: 1, timeout: 180000,
  use: { baseURL: `http://127.0.0.1:${porta}`, headless: true },
  webServer: {
    command: `LUME_E2E=1 LUME_APARELHO_SEGREDO=segredo-de-teste-com-mais-de-32-caracteres pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`,
    cwd: process.cwd(), url: `http://127.0.0.1:${porta}`, timeout: 60000,
  },
});
