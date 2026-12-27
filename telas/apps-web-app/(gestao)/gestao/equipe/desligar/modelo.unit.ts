import { test, expect } from '@playwright/test';
import { FormSchema, AlvoSchema, mensagemErro, indisponivel, rotuloPerfil } from './modelo';
const base = { vinculoId:'81000000-0000-4000-8000-000000000001', pedido:'81000000-0000-4000-8000-000000000002', motivo:'fim_contrato', data:'13/12/2026', substitutoId:'', confirmacao:'Pessoa docente' };
test('data civil válida, motivo fechado e substituto opcional', () => {
  expect(FormSchema.parse(base)).toMatchObject({data:'2026-12-13', substitutoId:undefined});
  for (const data of ['31/02/2026','2026-12-13','1/1/2026']) expect(FormSchema.safeParse({...base,data}).success).toBe(false);
  expect(FormSchema.safeParse({...base,motivo:'texto livre'}).success).toBe(false);
  expect(FormSchema.safeParse({...base,substitutoId:'pessoa'}).success).toBe(false);
});
test('compatibilidade distingue função ausente, permissão e pedido divergente', () => {
  expect(mensagemErro('PGRST202')).toBe(indisponivel);
  expect(mensagemErro('42883')).toBe(indisponivel);
  expect(mensagemErro('42501')).toContain('Sem permissão');
  expect(mensagemErro('22023')).toContain('diferente da tentativa');
  expect(mensagemErro()).toContain('mesmo pedido');
});
test('coordenação aparece como alvo de desligamento com rótulo próprio', () => {
  const alvo = { id:'81000000-0000-4000-8000-000000000003', pessoa_id:'81000000-0000-4000-8000-000000000004', nome:'Pessoa da coordenação', perfil:'coordenacao', desde:'2026-01-01' };
  expect(AlvoSchema.parse(alvo).perfil).toBe('coordenacao');
  expect(rotuloPerfil('coordenacao')).toBe('Coordenação');
  expect(rotuloPerfil('direcao')).toBe('Direção');
  expect(rotuloPerfil('professor')).toBe('Professor');
});
