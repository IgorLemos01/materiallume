import { defineConfig } from '@playwright/test';

// "Ir ao quadro" com dois navegadores. O canal é o de teste (packages/server/src/sala/quadro/canal-de-teste.ts), subido pelo próprio teste.
const base = Number(process.env.LUME_PORTA_BASE ?? 38100);
export const PORTA_WEB = base + 76;
export const PORTA_CANAL = base + 77;
export const SEGREDO_CANAL = 'segredo-do-canal-de-teste-com-mais-de-32-caracteres';
export default defineConfig({
  testDir: '.', testMatch: 'quadro.e2e.ts', workers: 1, timeout: 180000,
  use: { baseURL: `http://127.0.0.1:${PORTA_WEB}`, headless: true },
  webServer: {
    command: `LUME_E2E=1 LUME_APARELHO_SEGREDO=segredo-de-teste-com-mais-de-32-caracteres LUME_SALA_URL=ws://127.0.0.1:${PORTA_CANAL} LUME_SALA_SEGREDO=${SEGREDO_CANAL} pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${PORTA_WEB}`,
    cwd: process.cwd(), url: `http://127.0.0.1:${PORTA_WEB}`, timeout: 60000, reuseExistingServer: false,
  },
});
