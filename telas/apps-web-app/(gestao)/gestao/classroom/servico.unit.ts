import { test, expect } from '@playwright/test';
import {
  Entrada,
  clienteClassroomDemonstracao,
  cursosDeDemonstracao,
  simularImportacao,
} from '../../../../lib/classroom/servico';
import { executarEtapa } from '../../../../lib/classroom/execucao';
const entrada = { cursoId: 'demonstracao', serie: '6º ano', turno: 'manha' };
test('valida os campos e rejeita curso arbitrário', () => {
  expect(Entrada.safeParse(entrada).success).toBe(true);
  for (const alteracao of [{ serie: '' }, { turno: 'outro' }, { cursoId: 'externo' }]) expect(Entrada.safeParse({ ...entrada, ...alteracao }).success).toBe(false);
});
test('reutiliza importador e mantém simulação repetível sem gravar', async () => {
  const resultado = await simularImportacao(entrada);
  expect(resultado).toEqual({ truncado: false, total: 3, aceitos: 2, rejeitados: ['aluno 3 rejeitado: cadastro incompleto (nome obrigatório).'] });
  expect(await simularImportacao(entrada)).toEqual(resultado);
});
test('diferencia curso vazio de falha de consulta', async () => {
  expect(await simularImportacao({ ...entrada, cursoId: 'vazio' })).toEqual({ truncado: false, total: 0, aceitos: 0, rejeitados: [] });
  await expect(simularImportacao({ ...entrada, cursoId: 'erro' })).rejects.toThrow('indisponivel');
});

test('grava com escola real e repositório Supabase, sem usar o roster de demonstração', async () => {
  const { gravarImportacaoClassroom } = await import('../../../../lib/classroom/servico');
  const escolaId = '00000000-0000-4000-8000-000000000099';
  const chamadas: { nome: string; parametros: Record<string, unknown> }[] = [];
  const resultado = await gravarImportacaoClassroom({ ...entrada, cursoId: 'curso-real', escolaId, anoLetivo: 2028 }, {
    async obterCurso(id) { return { id, name: 'Turma artificial de teste' }; },
    async listarAlunos() { return { students: [{ userId: 'teste-1', profile: { name: { fullName: 'Estudante artificial' } } }] }; },
  }, { async rpc(nome, parametros) { chamadas.push({ nome, parametros }); return { data: 'inalterado', error: null }; } });
  expect(chamadas.map(c => c.nome)).toEqual(['importacao_gravar_turma', 'importacao_gravar_aluno']);
  expect(chamadas.every(c => c.parametros.p_escola_id === escolaId && c.parametros.p_ano_letivo === 2028)).toBe(true);
  expect(chamadas[0]?.parametros.p_codigo).toBe('gc-curso-real');
  expect(resultado.alunos.inalterados).toBe(1);
});

test('propaga truncamento real do importador sem confundir com rejeições', async () => {
  const resultado = await simularImportacao({ ...entrada, cursoId: 'truncado' });
  expect(resultado).toEqual({ truncado: true, total: 3, aceitos: 2, rejeitados: ['aluno 3 rejeitado: cadastro incompleto (nome obrigatório).'] });
});

test('demonstração e cursos fictícios só existem com LUME_E2E', async () => {
  expect(cursosDeDemonstracao().map(c => c.id)).toEqual(['demonstracao', 'vazio', 'erro', 'truncado']);
  const anterior = process.env.LUME_E2E;
  process.env.LUME_E2E = '0';
  try {
    expect(cursosDeDemonstracao()).toEqual([]);
    expect(() => clienteClassroomDemonstracao()).toThrow('somente em teste');
    await expect(simularImportacao(entrada)).rejects.toThrow('somente em teste');
  } finally {
    process.env.LUME_E2E = anterior;
  }
});

function formulario(extra: Record<string, string> = {}) {
  const form = new FormData();
  for (const [campo, valor] of Object.entries({ ...entrada, ...extra })) form.set(campo, valor);
  return form;
}

test('prévia não grava e usa repositório em memória', async () => {
  let chamadas = 0;
  const estado = await executarEtapa(formulario(), {
    clienteGoogle: clienteClassroomDemonstracao(),
    clienteSupabase: { async rpc() { chamadas++; return { data: 'criado', error: null }; } },
    escolaId: '00000000-0000-4000-8000-000000000099',
    anoLetivo: 2028,
  });
  expect(estado.fase).toBe('previa');
  expect(estado.previa).toMatchObject({ truncado: false, total: 3, aceitos: 2 });
  expect(estado.previa?.rejeitados).toEqual(['aluno 3 rejeitado: cadastro incompleto (nome obrigatório).']);
  expect(chamadas).toBe(0);
});

test('confirmação grava com a escola e o ano revalidados e ignora escola/ano do formulário', async () => {
  const chamadas: { nome: string; parametros: Record<string, unknown> }[] = [];
  const estado = await executarEtapa(formulario({
    etapa: 'confirmar',
    escolaId: '00000000-0000-4000-8000-000000000088',
    anoLetivo: '1999',
  }), {
    clienteGoogle: clienteClassroomDemonstracao(),
    clienteSupabase: { async rpc(nome, parametros) { chamadas.push({ nome, parametros }); return { data: 'criado', error: null }; } },
    escolaId: '00000000-0000-4000-8000-000000000099',
    anoLetivo: 2028,
  });
  expect(estado.fase).toBe('concluido');
  expect(estado.relatorio).toMatchObject({ criados: 2, atualizados: 0, inalterados: 0, truncado: false });
  expect(chamadas.map(c => c.nome)).toEqual(['importacao_gravar_turma', 'importacao_gravar_aluno', 'importacao_gravar_aluno']);
  expect(chamadas.every(c => c.parametros.p_escola_id === '00000000-0000-4000-8000-000000000099' && c.parametros.p_ano_letivo === 2028)).toBe(true);
});

test('turma cortada só grava depois da ciência explícita', async () => {
  let chamadas = 0;
  const deps = {
    clienteGoogle: clienteClassroomDemonstracao(),
    clienteSupabase: { async rpc() { chamadas++; return { data: 'criado' as const, error: null }; } },
    escolaId: '00000000-0000-4000-8000-000000000099',
    anoLetivo: 2028,
  };
  const semCiencia = formulario({ cursoId: 'truncado', etapa: 'confirmar' });
  const recusada = await executarEtapa(semCiencia, deps);
  expect(recusada.fase).toBe('previa');
  expect(recusada.mensagem).toContain('ciente');
  expect(chamadas).toBe(0);

  const comCiencia = formulario({ cursoId: 'truncado', etapa: 'confirmar', cienteTruncamento: 'sim' });
  const concluida = await executarEtapa(comCiencia, deps);
  expect(concluida.fase).toBe('concluido');
  expect(concluida.relatorio).toMatchObject({ criados: 2, truncado: true });
  expect(chamadas).toBe(3);
});

test('entrada inválida não gera prévia nem escrita', async () => {
  let chamadas = 0;
  const estado = await executarEtapa(formulario({ serie: '' }), {
    clienteGoogle: clienteClassroomDemonstracao(),
    clienteSupabase: { async rpc() { chamadas++; return { data: 'criado', error: null }; } },
    escolaId: '00000000-0000-4000-8000-000000000099',
    anoLetivo: 2028,
  });
  expect(estado).toEqual({ fase: 'erro', mensagem: 'Escolha o curso, informe a série e selecione o turno.' });
  expect(chamadas).toBe(0);
});
