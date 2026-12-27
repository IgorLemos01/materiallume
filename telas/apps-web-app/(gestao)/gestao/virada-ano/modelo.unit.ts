import { test, expect } from '@playwright/test';
import { ajustesVazios, dataBR, dataNoFuso, erroRpc, EntradaSchema, montarEntrada, motivoTexto, motivos, numerosDoAviso, podeAplicar, type Simulacao } from './modelo';

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const sim = (resumo: Partial<Simulacao['resumo']> = {}, movimentos: Simulacao['movimentos'] = []): Simulacao => ({ escola: U(1), origem: 2026, destino: 2027, versao: 'v', turmas: [], movimentos, conflitos: [], lotacoesPropostas: [], resumo: { alunos: 3, promovidos: 1, retidos: 1, outraTurma: 0, saem: 1, semDestino: 0, turmasCriadas: 2, ...resumo } });

test('entrada só leva escolhas completas e nenhum nome', () => {
  const a = ajustesVazios();
  a.alunos[U(2)] = { acao: 'retido', destino: '1R' };
  a.alunos[U(3)] = { acao: 'outra_turma' }; // sem destino ainda: não vai
  a.alunos[U(4)] = { acao: 'saiu' };
  a.alunos[U(5)] = { acao: 'promovido' }; // é a proposta: não vai
  a.novas.push({ codigo: '1R', serie: '1', turno: 'manha' });
  const e = montarEntrada(U(1), 2026, a);
  expect(e.alunos).toEqual([{ aluno: U(2), acao: 'retido', destino: '1R' }, { aluno: U(4), acao: 'saiu' }]);
  expect(EntradaSchema.safeParse(e).success).toBe(true);
  expect(JSON.stringify(e)).not.toMatch(/nome/i);
});
test('entrada recusa anos fora da regra e saiu com destino', () => {
  expect(EntradaSchema.safeParse({ ...montarEntrada(U(1), 2026, ajustesVazios()), destino: 2030 }).success).toBe(false);
  expect(EntradaSchema.safeParse({ ...montarEntrada(U(1), 1999, ajustesVazios()), destino: 2000 }).success).toBe(false);
  expect(EntradaSchema.safeParse({ ...montarEntrada(U(1), 2026, ajustesVazios()), alunos: [{ aluno: U(2), acao: 'saiu', destino: '1A' }] }).success).toBe(false);
  expect(EntradaSchema.safeParse({ ...montarEntrada(U(1), 2026, ajustesVazios()), alunos: [{ aluno: U(2), acao: 'retido' }] }).success).toBe(false);
});
test('aviso diz os números do servidor e só libera sem pendência', () => {
  expect(numerosDoAviso(sim())).toEqual({ turmasCriadas: 2, movidos: 2, saem: 1 });
  expect(podeAplicar(sim())).toBe(true);
  expect(podeAplicar(sim({ semDestino: 1 }))).toBe(false);
  expect(podeAplicar(sim({ alunos: 0 }))).toBe(false);
  expect(podeAplicar(sim({}, [{ matricula: U(9), aluno: U(2), origem: U(3), acao: 'promovido', destino: null, motivo: 'serie_sem_sucessor' }]))).toBe(false);
});
test('todo motivo tem texto com o que fazer; datas em DD/MM/AAAA', () => {
  for (const m of Object.keys(motivos)) expect(motivoTexto(m).length).toBeGreaterThan(20);
  expect(motivoTexto('desconhecido')).toContain('Decida');
  expect(dataBR('2027-01-01')).toBe('01/01/2027');
  expect(dataNoFuso('2026-12-31T23:30:00Z', 'America/Sao_Paulo')).toBe('31/12/2026');
  expect(dataNoFuso('lixo', 'America/Sao_Paulo')).toBe('');
});
test('erros do banco viram frases curtas', () => {
  expect(erroRpc('42883').tipo).toBe('indisponivel');
  expect(erroRpc('PGRST202').mensagem).toContain('ainda não disponível');
  expect(erroRpc('40001').mensagem).toBe('Os dados mudaram. Simule de novo.');
  expect(erroRpc('42501').tipo).toBe('permissao');
  expect(erroRpc('55000', 'nao pode desfazer: ja ha lancamentos no ano novo (avaliacoes)').mensagem).toBe('Nao pode desfazer: ja ha lancamentos no ano novo (avaliacoes)');
  expect(erroRpc('XX000').tipo).toBe('falha');
});

test('resultado oficial: aprovado passa, retido vai para a turma comum da mesma série, o resto espera escolha', async () => {
  const { ajustesIniciais, faltaEscolher, sugerirResultados } = await import('./resultados');
  const materia = { disciplina: 'Matemática', media: 7, situacao: 'aprovado' as const, previa: false };
  const aluno = (n: number) => ({ alunoId: U(n), nome: `Pessoa fictícia ${n}`, materias: [materia], propostaRetencao: false, decisao: null, retencaoSemProposta: false });
  const s = sugerirResultados([{ serie: '6', turno: 'manha', resultado: { anoLetivo: 2026, itens: [aluno(1), { ...aluno(2), decisao: { decisao: 'retido', em: '2026-12-14' } }, { ...aluno(3), materias: [{ ...materia, previa: true }] }, { ...aluno(4), materias: [] }, aluno(9)] } }]);
  const turma = (codigo: string, serie: string, turno: 'manha' | 'tarde' = 'manha') => ({ codigo, serie, turno, destino: null, origens: [], criar: true, conflito: null, alunos: [] });
  const movimentos = [1, 2, 3, 4].map(n => ({ matricula: U(50 + n), aluno: U(n), origem: U(10), acao: 'promovido' as const, destino: 'A', motivo: null }));
  const a = ajustesIniciais({ turmas: [turma('A', '7'), turma('B', '6'), turma('C', '6', 'tarde')], movimentos }, s);
  expect(a).toEqual({ turmas: {}, novas: [], alunos: { [U(1)]: { acao: 'promovido' }, [U(2)]: { acao: 'retido', destino: 'B' } } });
  expect(movimentos.filter(m => faltaEscolher(m, a)).map(m => m.aluno)).toEqual([U(3), U(4)]);
  // Duas turmas possíveis ou nenhuma: a direção escolhe, e a virada não segue com o retido como "Passou".
  for (const turmas of [[turma('B', '6'), turma('D', '6')], [turma('A', '7')]]) {
    const b = ajustesIniciais({ turmas, movimentos }, s);
    expect(b.alunos[U(2)]).toEqual({ acao: 'retido' });
    expect(faltaEscolher(movimentos[1]!, b)).toBe(true);
  }
  // Turma que a escola já abriu no ano novo e ainda está vazia também vale.
  expect(ajustesIniciais({ turmas: [turma('A', '7')], movimentos }, { ...s, prontas: [{ codigo: 'N', serie: '6', turno: 'manha' }] }).alunos[U(2)]).toEqual({ acao: 'retido', destino: 'N' });
});

test('escola sem média definida: a virada segue como antes, todos com a proposta', async () => {
  const { ajustesIniciais, sugerirResultados } = await import('./resultados');
  const s = sugerirResultados([{ serie: '6', turno: 'manha', resultado: { anoLetivo: 2026, itens: [{ alunoId: U(1), nome: 'Pessoa fictícia', materias: [{ disciplina: 'Artes', media: 4, situacao: null, previa: false }], propostaRetencao: false, decisao: null, retencaoSemProposta: false }] } }]);
  expect(ajustesIniciais({ turmas: [], movimentos: [{ matricula: U(51), aluno: U(1), origem: U(10), acao: 'promovido', destino: 'A', motivo: null }] }, s).alunos).toEqual({ [U(1)]: { acao: 'promovido' } });
});

test('série seguinte e código da turma seguem o banco (0091)', async () => {
  const { serieProxima, serieDestino, codigoDestino, chaveSerie, temEnsinoMedio } = await import('./serie');
  expect(['6', '6º ano', '6o ano', '6° ano', '  6º   ANO '].map(serieProxima)).toEqual(['7', '7º ano', '7º ano', '7º ano', '7º ano']);
  expect([serieProxima('1ª série'), serieProxima('2ª SÉRIE'), serieProxima('3ª série'), serieProxima('Sexto ano'), serieProxima('Maternal II'), serieProxima('9')]).toEqual(['2ª série', '3ª série', null, null, null, null]);
  expect([serieDestino('9º ano', true), serieDestino('9º ano', false), serieDestino('3ª série', true)]).toEqual(['1ª série', null, null]);
  expect(temEnsinoMedio(['6º ano', '1ª série'])).toBe(true);
  expect(temEnsinoMedio(['6º ano', '9º ano'])).toBe(false);
  expect(['EF6-MA', 'P1', 'T9', 'EF6-2A'].map(c => codigoDestino(c, '6º ano', true))).toEqual(['EF7-MA', 'P1', 'T9', 'EF6-2A']);
  expect([codigoDestino('6A', '6º ano', true), codigoDestino('A-6A', '6º ano', true), codigoDestino('EF9-MA', '9º ano', true), codigoDestino('EF9-MA', '9º ano', false)]).toEqual(['7A', 'A-7A', 'EM1-MA', 'EF9-MA']);
  expect(chaveSerie(' 7o  Ano ')).toBe('7º ano');
});
test('retido vai para a turma comum mesmo com a série escrita de outro jeito', async () => {
  const { ajustesIniciais, sugerirResultados } = await import('./resultados');
  const item = { alunoId: U(2), nome: 'Pessoa fictícia', materias: [], propostaRetencao: false, decisao: { decisao: 'retido' as const, em: '2026-12-14' }, retencaoSemProposta: false };
  const s = sugerirResultados([{ serie: '7o ano', turno: 'manha', resultado: { anoLetivo: 2026, itens: [item] } }]);
  const turmas = [{ codigo: 'EF7-MA', serie: '7º ano', turno: 'manha' as const, destino: null, origens: [], criar: true, conflito: null, alunos: [] }];
  expect(ajustesIniciais({ turmas, movimentos: [{ matricula: U(51), aluno: U(2), origem: U(10), acao: 'promovido', destino: 'EF7-MA', motivo: null }] }, s).alunos[U(2)]).toEqual({ acao: 'retido', destino: 'EF7-MA' });
});
