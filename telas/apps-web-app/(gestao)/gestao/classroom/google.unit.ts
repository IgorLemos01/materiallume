import { test, expect } from '@playwright/test';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  ErroGoogleNaoConectado,
  ErroGoogleResposta,
  credenciaisGoogleConfiguradas,
  criarClienteClassroomGoogle,
  obterTokenGoogle,
} from '../../../../lib/classroom/google';

test('só considera OAuth configurado com as duas chaves preenchidas', () => {
  expect(credenciaisGoogleConfiguradas({})).toBe(false);
  expect(credenciaisGoogleConfiguradas({ GOOGLE_CLIENT_ID: 'id' })).toBe(false);
  expect(credenciaisGoogleConfiguradas({ GOOGLE_CLIENT_SECRET: 'segredo' })).toBe(false);
  expect(credenciaisGoogleConfiguradas({ GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'segredo' })).toBe(true);
  expect(credenciaisGoogleConfiguradas({ GOOGLE_CLIENT_ID: ' ', GOOGLE_CLIENT_SECRET: 'segredo' })).toBe(false);
});

test('monta as chamadas do Classroom com o token da sessão e pagina alunos', async () => {
  const chamadas: { url: string; autorizacao: string | null }[] = [];
  const buscar = async (url: string, init: RequestInit) => {
    chamadas.push({ url, autorizacao: new Headers(init.headers).get('authorization') });
    return new Response(JSON.stringify({ students: [{ userId: '1' }], nextPageToken: 'proxima' }), { status: 200 });
  };
  const cliente = criarClienteClassroomGoogle('token-de-teste', buscar);
  const pagina = await cliente.listarAlunos('curso/1');
  expect(pagina.students).toHaveLength(1);
  expect(pagina.nextPageToken).toBe('proxima');
  expect(chamadas[0]?.url).toContain('/courses/curso%2F1/students?pageSize=100');
  expect(chamadas[0]?.autorizacao).toBe('Bearer token-de-teste');

  await cliente.listarAlunos('curso/1', 'abc');
  expect(chamadas[1]?.url).toContain('pageToken=abc');
});

test('erro HTTP e resposta fora do contrato não viram dado bom', async () => {
  const proibido = async () => new Response('{"error":"forbidden"}', { status: 403 });
  await expect(criarClienteClassroomGoogle('t', proibido).obterCurso('1')).rejects.toBeInstanceOf(ErroGoogleResposta);
  const estranho = async () => new Response('{"alunos":[]}', { status: 200 });
  await expect(criarClienteClassroomGoogle('t', estranho).listarAlunos('1')).rejects.toBeInstanceOf(ErroGoogleResposta);
  expect(() => criarClienteClassroomGoogle(' ')).toThrow(ErroGoogleNaoConectado);
});

test('token do Google vem da sessão; sem provider_token, pede reconexão', async () => {
  const comToken = { auth: { getSession: async () => ({ data: { session: { provider_token: 'google-token' } }, error: null }) } } as unknown as SupabaseClient;
  expect(await obterTokenGoogle(comToken)).toBe('google-token');
  const semToken = { auth: { getSession: async () => ({ data: { session: null }, error: null }) } } as unknown as SupabaseClient;
  await expect(obterTokenGoogle(semToken)).rejects.toBeInstanceOf(ErroGoogleNaoConectado);
});
