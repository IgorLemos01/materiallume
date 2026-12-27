import { defineConfig } from '@playwright/test';
const base = Number(process.env.LUME_PORTA_BASE ?? 38100);
const env = { NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${base + 97}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'chave-anon-ficticia', LUME_ORIGEM_PUBLICA: 'https://app.example.invalid', LUME_RECUPERACAO_SEGREDO: 'segredo-ficticio-local-exclusivo-do-teste-236' };
export default defineConfig({
  testDir: '.', testMatch: 'replicas.http.ts', workers: 1, timeout: 90000,
  use: { baseURL: `http://127.0.0.1:${base + 96}` },
  webServer: [
    { command: 'node app/entrar/testes/provedor.mjs', cwd: process.cwd(), url: `${env.NEXT_PUBLIC_SUPABASE_URL}/teste/estado`, reuseExistingServer: false },
    // Duas instâncias Next em processos distintos, lendo o mesmo build de produção.
    ...[96, 98].map(offset => ({ cwd: process.cwd(), command: `pnpm exec next start --hostname 127.0.0.1 --port ${base + offset}`, url: `http://127.0.0.1:${base + offset}/entrar`, reuseExistingServer: false, timeout: 120000, env })),
  ],
});
