import { resolve } from 'node:path';
import { defineConfig } from '@playwright/test';

const portaBase = Number(process.env.LUME_PORTA_BASE ?? 38100);
const porta = portaBase + 22;
export default defineConfig({
  testDir: '.', expect: { timeout: 20_000 }, testMatch: ['revisao.spec.ts', 'repositorio.test.ts', 'fechamento.test.ts', 'fechamento.spec.ts', 'nota-sugerida.test.ts', 'resultados/linhas.test.ts'], workers: 1, reporter: 'list',
  outputDir: resolve(__dirname, '../../../../test-results/provas'),
  use: { baseURL: `http://127.0.0.1:${porta}`, headless: true },
  webServer: process.env.LUME_TESTE_UNIDADE ? undefined : { cwd: resolve(__dirname, '../../../..'), command: `LUME_E2E=1 pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`, url: `http://127.0.0.1:${porta}`, timeout: 120_000, reuseExistingServer: false, env: { LUME_E2E: '1' } },
});
