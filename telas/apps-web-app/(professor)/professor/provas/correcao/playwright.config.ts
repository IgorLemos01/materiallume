import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';
const porta = Number(process.env.LUME_PORTA_BASE ?? 38100) + 84;
export default defineConfig({ testDir: '.', testMatch: '*.spec.ts', workers: 1, reporter: 'list', outputDir: resolve(__dirname, '../../../../../test-results/correcao'), use: { baseURL: `http://127.0.0.1:${porta}`, headless: true }, webServer: process.env.LUME_TESTE_UNIDADE ? undefined : { cwd: resolve(__dirname, '../../../../..'), command: `LUME_E2E=1 pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`, url: `http://127.0.0.1:${porta}`, timeout: 120000, reuseExistingServer: false } });
