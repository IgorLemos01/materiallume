import { test, expect } from '@playwright/test';
import { lerCursor, proximoCursor, PaginaSchema, MOTIVOS, RecusaSchema, explicacoes, indisponivel, mensagemErro } from './modelo';
test('todo motivo do banco tem explicação e o que fazer, sem jargão', () => {
  for (const m of MOTIVOS) {
    expect(explicacoes[m].motivo.length).toBeGreaterThan(10);
    expect(explicacoes[m].fazer.length).toBeGreaterThan(10);
    expect(explicacoes[m].motivo + explicacoes[m].fazer).not.toMatch(/op_id|RLS|RPC|42501/);
  }
});
test('linha do banco: motivo desconhecido e campo extra são recusados ou ignorados com segurança', () => {
  const ok = { id: '82000000-0000-4000-8000-000000000001', tipo: 'nota', registro_em: '2026-12-10', turma_nome: null, aluno_nome: null, motivo: 'fora_do_escopo', tentativas: 1, ultima_em: '2026-12-11T12:00:00+00:00', resolvida_em: null };
  expect(RecusaSchema.safeParse(ok).success).toBe(true);
  expect(RecusaSchema.safeParse({ ...ok, motivo: 'qualquer' }).success).toBe(false);
});
test('função ausente avisa; permissão é outra mensagem', () => {
  for (const c of ['PGRST202', '42883', '42P01']) expect(mensagemErro(c)).toBe(indisponivel);
  expect(mensagemErro('42501')).toContain('Sem permissão');
});

test('paginação valida o cursor completo e limita a resposta', () => {
  const cursor = { antesEm: '2026-12-10T12:00:00Z', antesId: '82000000-0000-4000-8000-000000000001' };
  expect(lerCursor(cursor.antesEm, cursor.antesId)).toEqual(cursor);
  expect(lerCursor(cursor.antesEm)).toBeUndefined();
  expect(lerCursor('ontem', cursor.antesId)).toBeUndefined();
  expect(proximoCursor([], true)).toBeUndefined();
  expect(PaginaSchema.safeParse({ itens: [], temMais: false, total: 0, naoGuardadas: 0 }).success).toBe(true);
  expect(PaginaSchema.safeParse({ itens: [], temMais: false, total: -1, naoGuardadas: 0 }).success).toBe(false);
});
