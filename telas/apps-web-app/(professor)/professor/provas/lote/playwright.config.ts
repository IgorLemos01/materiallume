import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';

const porta = Number(process.env.LUME_PORTA_BASE ?? 38100) + 41;
export default defineConfig({
  testDir: '.', expect: { timeout: 20_000 }, testMatch: ['lote.spec.ts', 'sem-folha/*.spec.ts'], workers: 1, reporter: 'list', outputDir: './resultados',
  use: { baseURL: `http://127.0.0.1:${porta}`, headless: true },
  webServer: { cwd: resolve(__dirname, '../../../../..'), command: `LUME_E2E=1 pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`, url: `http://127.0.0.1:${porta}`, timeout: 120_000, reuseExistingServer: false, env: { LUME_E2E: '1' } },
});
