import { defineConfig } from '@playwright/test';
const base = Number(process.env.LUME_PORTA_BASE ?? 38100);
const porta = base + 96;
const auth = base + 97;
export default defineConfig({
  testDir: '.', testMatch: '*.spec.ts', workers: 1, timeout: 90000,
  use: { baseURL: `http://127.0.0.1:${porta}`, headless: true },
  projects: [375, 1440].map(width => ({ name: `${width}px`, use: { viewport: { width, height: 900 }, extraHTTPHeaders: { 'x-real-ip': `origem-ficticia-${width}` } } })),
  webServer: [
    { command: 'node app/entrar/testes/provedor.mjs', cwd: process.cwd(), url: `http://127.0.0.1:${auth}/teste/estado`, reuseExistingServer: false },
    { command: `pnpm exec next dev --webpack --hostname 127.0.0.1 --port ${porta}`, cwd: process.cwd(), url: `http://127.0.0.1:${porta}/entrar`, reuseExistingServer: false, timeout: 120000,
      env: { NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${auth}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'chave-anon-ficticia', LUME_ORIGEM_PUBLICA: 'https://app.example.invalid', LUME_RECUPERACAO_SEGREDO: 'segredo-ficticio-local-exclusivo-do-teste-236', LUME_CONFIAR_PROXY_IP: '1', LUME_LIMITE_SEGREDO: 'segredo-ficticio-dos-limites-local-257' } },
  ],
});
