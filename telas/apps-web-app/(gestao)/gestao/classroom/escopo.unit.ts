import { test, expect } from '@playwright/test';
import {
  ErroEscopo, MENSAGEM_FALHA_PARCIAL, anosPermitidos, hojeEmSaoPaulo, mensagemDeEscopo, resolverEscopo, type ClienteEscopo,
} from '../../../../lib/importar/escopo';

const A = '27000000-0000-4000-8000-00000000000a';
const B = '27000000-0000-4000-8000-00000000000b';
const FORA = '27000000-0000-4000-8000-00000000000c'; // escola de outra rede
const rede = (...ids: string[]): ClienteEscopo => ({
  async rpc() { return { data: ids.map((id, i) => ({ id, nome: `Escola ${i}` })), error: null }; },
});
const agora = new Date('2026-12-11T15:00:00Z');

test('secretaria de rede com duas escolas escolhe uma; a de outra rede é recusada', async () => {
  expect(await resolverEscopo(rede(A, B), B, '2027', agora)).toEqual({ escolaId: B, anoLetivo: 2027 });
  await expect(resolverEscopo(rede(A, B), FORA, '2027', agora)).rejects.toMatchObject({ codigo: 'escola_fora_do_escopo' });
  await expect(resolverEscopo(rede(A, B), undefined, '2027', agora)).rejects.toBeInstanceOf(ErroEscopo);
});

test('direção só tem a própria escola', async () => {
  expect(await resolverEscopo(rede(A), A, 2026, agora)).toEqual({ escolaId: A, anoLetivo: 2026 });
  await expect(resolverEscopo(rede(A), B, 2026, agora)).rejects.toMatchObject({ codigo: 'escola_fora_do_escopo' });
});

test('ano fora da lista é recusado; vale o ano de São Paulo', async () => {
  expect(anosPermitidos(agora)).toEqual([2026, 2027]);
  for (const ano of ['2025', '2028', '1999', 'abc', '']) {
    await expect(resolverEscopo(rede(A), A, ano, agora)).rejects.toMatchObject({ codigo: 'ano_fora_da_lista' });
  }
  const viradaUtc = new Date('2027-01-01T01:00:00Z'); // ainda 31/12/2026 em São Paulo
  expect(hojeEmSaoPaulo(viradaUtc)).toBe('2026-12-31');
  expect(anosPermitidos(viradaUtc)).toEqual([2026, 2027]);
});

test('erro do banco vira erro tipado e mensagens em português', async () => {
  const falha: ClienteEscopo = { async rpc() { return { data: null, error: { message: 'x' } }; } };
  const erro = await resolverEscopo(falha, A, 2027, agora).catch((e) => e);
  expect(erro).toMatchObject({ codigo: 'consulta_falhou' });
  expect(mensagemDeEscopo(erro)).toContain('Não foi possível consultar');
  expect(mensagemDeEscopo(new ErroEscopo('ano_fora_da_lista'))).toContain('ano letivo');
  expect(mensagemDeEscopo(new Error('outro'))).toBeNull();
});

test('falha parcial avisa que parte pode ter sido gravada e que repetir é seguro', () => {
  expect(MENSAGEM_FALHA_PARCIAL).toMatch(/Parte dos dados pode ter sido gravada/);
  expect(MENSAGEM_FALHA_PARCIAL).toMatch(/Repetir é seguro/);
});
