import { defineConfig } from '@playwright/test';

const portaBase = Number(process.env.LUME_PORTA_BASE ?? 38100);
const porta = portaBase + 40;
export default defineConfig({ timeout: 180000, testDir: '.', testMatch: '*.spec.ts', workers: 1,
  use: { baseURL: `http://127.0.0.1:${porta}`, headless: true },
  webServer: { command: `LUME_E2E=1 LUME_APARELHO_SEGREDO=segredo-de-teste-com-mais-de-32-caracteres pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`, cwd: process.cwd(), url: `http://127.0.0.1:${porta}`, timeout: 60000, reuseExistingServer: false },
});
