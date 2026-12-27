import { test, expect } from '@playwright/test';
import { criarRepositorioSupabase, type ClienteRpcImportacao } from '../../../../lib/importar/repositorio-supabase';
import { ErroColisaoPseudonimo, gravarAlunoComPseudonimo } from '../../../../../../packages/server/src/importador';
const escola = '00000000-0000-4000-8000-000000000001';
const turma = { codigo: 'T1', nome: 'Turma artificial', serie: '6', turno: 'manha' as const };
const aluno = { matricula: 'M1', nome: 'Estudante artificial', turmaCodigo: 'T1', pseudonimoNovo: 'aluno_0123456789abcdef' };
test('mapeia parâmetros e os três resultados das RPCs', async () => {
  const chamadas: unknown[] = [];
  let resultado = 'criado';
  const repo = criarRepositorioSupabase({ async rpc(nome, parametros) { chamadas.push({ nome, parametros }); return { data: resultado, error: null }; } });
  expect(await repo.gravarTurma(escola, 2027, turma)).toBe('criado');
  expect(chamadas[0]).toEqual({ nome: 'importacao_gravar_turma', parametros: { p_escola_id: escola, p_ano_letivo: 2027, p_codigo: 'T1', p_nome: turma.nome, p_serie: '6', p_turno: 'manha' } });
  resultado = 'atualizado';
  expect(await repo.gravarAluno(escola, 2027, aluno)).toBe('atualizado');
  expect(chamadas[1]).toEqual({ nome: 'importacao_gravar_aluno', parametros: { p_escola_id: escola, p_ano_letivo: 2027, p_matricula: 'M1', p_nome: aluno.nome, p_turma_codigo: 'T1', p_pseudonimo_novo: aluno.pseudonimoNovo } });
  resultado = 'inalterado';
  expect(await repo.gravarAluno(escola, 2027, aluno)).toBe('inalterado');
});
test('valida antes de chamar o banco e rejeita resposta inesperada', async () => {
  let chamadas = 0;
  const repo = criarRepositorioSupabase({ async rpc() { chamadas++; return { data: 'outro', error: null }; } });
  await expect(repo.gravarTurma('invalido', 2027, turma)).rejects.toThrow();
  await expect(repo.gravarAluno(escola, 1999, aluno)).rejects.toThrow();
  await expect(repo.gravarAluno(escola, 2027, { ...aluno, pseudonimoNovo: 'nome' })).rejects.toThrow();
  expect(chamadas).toBe(0);
  await expect(repo.gravarTurma(escola, 2027, turma)).rejects.toThrow();
});
test('repete somente colisão da constraint de pseudônimo do PostgREST', async () => {
  let chamadas = 0;
  const repo = criarRepositorioSupabase({ async rpc() { chamadas++; return chamadas === 1 ? { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint "alunos_pseudonimo_key"' } } : { data: 'criado', error: null }; } });
  expect(await gravarAlunoComPseudonimo(repo, escola, 2027, aluno)).toBe('criado');
  expect(chamadas).toBe(2);
  for (const erro of [{ code: '23505', message: 'outra constraint' }, { code: '42501', message: 'negado' }]) {
    const cliente: ClienteRpcImportacao = { async rpc() { return { data: null, error: erro }; } };
    await expect(criarRepositorioSupabase(cliente).gravarAluno(escola, 2027, aluno)).rejects.toEqual(erro);
  }
  await expect(criarRepositorioSupabase({ async rpc() { return { data: null, error: { code: '23505', constraint: 'alunos_pseudonimo_key', message: '' } }; } }).gravarAluno(escola, 2027, aluno)).rejects.toBeInstanceOf(ErroColisaoPseudonimo);
});
