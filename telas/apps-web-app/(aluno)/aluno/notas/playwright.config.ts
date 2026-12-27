import { defineConfig } from '@playwright/test';
const porta = Number(process.env.LUME_PORTA_BASE ?? 38100) + 60;
export default defineConfig({ testDir: '.', testMatch: '*.spec.ts', workers: 1, timeout: 90000,
  use: { baseURL: `http://127.0.0.1:${porta}`, headless: true },
  projects: [ { name: '375px', use: { viewport: { width: 375, height: 812 } } }, { name: '1440px', use: { viewport: { width: 1440, height: 900 } } } ],
  webServer: { cwd: process.cwd(), command: `LUME_E2E=1 pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`, url: `http://127.0.0.1:${porta}`, timeout: 60000 },
});
