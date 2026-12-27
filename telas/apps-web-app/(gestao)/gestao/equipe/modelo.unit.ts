import { test, expect } from '@playwright/test';
import { dataCivil, mostrarData, PedidoSchema, erroRpc } from './modelo';
const uuid = '00000000-0000-4000-8000-000000000001';
const base = { acao: 'lotar', pedido: uuid, escola: uuid, pessoa: uuid, turma: uuid, componente: 'Matemática', desde: '01/02/2027', ate: '', substituto: 'nao' };
test('dia civil sem normalizar datas impossíveis ou aceitar formato americano', () => {
  expect(dataCivil('29/02/2028')).toBe('2028-02-29');
  for (const data of ['29/02/2027', '31/04/2027', '2027-01-02', '13/13/2027', '']) expect(dataCivil(data)).toBe('');
  expect(mostrarData('2027-02-01')).toBe('01/02/2027');
});
test('substituição exige fim e período ordenado; encerramento exige data válida', () => {
  expect(PedidoSchema.parse(base)).toMatchObject({ desde: '2027-02-01', ate: null });
  expect(PedidoSchema.safeParse({ ...base, substituto: 'sim' }).success).toBe(false);
  expect(PedidoSchema.safeParse({ ...base, ate: '31/01/2027' }).success).toBe(false);
  expect(PedidoSchema.safeParse({ ...base, substituto: 'sim', ate: '01/02/2027' }).success).toBe(true);
  expect(PedidoSchema.safeParse({ acao: 'encerrar', pedido: uuid, escola: uuid, lotacao: uuid, ate: '' }).success).toBe(false);
  expect(PedidoSchema.safeParse({ ...base, pessoa: 'externo' }).success).toBe(false);
});
test('ausência de RPC tem aviso específico; permissão e conflito preservam motivo', () => {
  expect(erroRpc('PGRST202')).toContain('ainda não disponível');
  expect(erroRpc('42883')).toContain('outras telas');
  expect(erroRpc('42501')).toContain('Sem permissão');
  expect(erroRpc('23P01')).toContain('Já existe');
});
