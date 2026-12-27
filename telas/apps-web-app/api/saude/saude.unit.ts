import { test, expect } from '@playwright/test';
import config from '../../../next.config';
import { verificarSaude, criarLimite } from './saude';
import { GET } from './route';

const env = {
  NODE_ENV: 'production' as const,
  NEXT_PUBLIC_SUPABASE_URL: 'https://configuracao.exemplo.invalid',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'valor-ficticio-nao-expor',
};
const ambienteOriginal = process.env;
const headersOriginal = config.headers;
test.afterEach(() => { process.env = ambienteOriginal; config.headers = headersOriginal; });

test('saudável retorna só versão e booleanos, sem valores do ambiente', async () => {
  process.env = { ...env };
  const resposta = await GET();
  expect(resposta.status).toBe(200);
  expect(resposta.headers.get('cache-control')).toBe('no-store');
  const corpo = await resposta.json();
  expect(corpo).toEqual({ ok: true, versao: '0.1.0', verificacoes: {
    NEXT_PUBLIC_SUPABASE_URL: true, NEXT_PUBLIC_SUPABASE_ANON_KEY: true,
    modoTesteDesligadoEmProducao: true, cabecalhosDeSeguranca: true,
  } });
  expect(JSON.stringify(corpo)).not.toContain(env.NEXT_PUBLIC_SUPABASE_URL);
  expect(JSON.stringify(corpo)).not.toContain(env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
});

for (const nome of ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']) {
  for (const valor of [undefined, '', '  ']) {
    test(`${nome} ausente ou vazio (${String(valor)}) retorna 503`, async () => {
      process.env = { ...env, [nome]: valor };
      const resposta = await GET();
      expect(resposta.status).toBe(503);
      expect((await resposta.json()).verificacoes[nome]).toBe(false);
    });
  }
}
for (const valor of ['1', '0', '']) {
  test(`LUME_E2E definido como '${valor}' falha em produção`, async () => {
    process.env = { ...env, LUME_E2E: valor };
    expect((await GET()).status).toBe(503);
    expect((await verificarSaude({ ...env, NODE_ENV: 'development', LUME_E2E: valor })).ok).toBe(true);
  });
}
test('cabeçalho ausente ou erro de configuração falha sem expor exceção', async () => {
  process.env = { ...env };
  config.headers = async () => [];
  expect((await GET()).status).toBe(503);
  config.headers = async () => { throw new Error('valor-ficticio-nao-expor'); };
  const resposta = await GET();
  expect(resposta.status).toBe(503);
  expect(await resposta.text()).not.toContain('valor-ficticio-nao-expor');
});
test('limite permite 60, recusa excesso e renova a janela', () => {
  const limitar = criarLimite();
  for (let i = 0; i < 60; i++) expect(limitar(0)).toBe(0);
  expect(limitar(0)).toBe(60);
  expect(limitar(59_999)).toBe(1);
  expect(limitar(60_000)).toBe(0);
});
test('rota aplica 429 sem cache e informa Retry-After', async () => {
  let resposta = await GET();
  for (let i = 0; i < 60 && resposta.status !== 429; i++) resposta = await GET();
  expect(resposta.status).toBe(429);
  expect(Number(resposta.headers.get('retry-after'))).toBeGreaterThan(0);
  expect(resposta.headers.get('cache-control')).toBe('no-store');
  expect(await resposta.json()).toEqual({ erro: 'limite_de_taxa' });
});
