import { cookies } from 'next/headers';
import { createHash } from 'node:crypto';
import { obterSessao, criarClienteServidor } from '../../../../../../lib/sessao/servidor';
import { escolherModo } from '../../../../../../lib/sessao/modo';
import { cookieSessaoTeste, lerSessaoTeste } from '../../../../../../lib/sessao-teste';
import { ALUNOS_TESTE } from '../../../../../../lib/sala/contexto';
import { ProvasSupabase, ErroDoBancoProvas } from '../../../../../../../../packages/server/src/provas/supabase';
import type { AlunosSemFolha, RespostasDigitadas, ResultadoDigitacao, ResultadoMarcarAusente, ResultadoDesmarcarAusente } from '../../../../../../../../packages/server/src/provas/tipos';
import type { RespostaAtual, RespostaDigitada, QuestaoDigitavel } from './dominio';

export type Contexto = { modo: 'memoria' } | { modo: 'banco'; porta: ProvasSupabase };
/** Perfil conferido a cada chamada. `null` = sem permissão. */
export async function contextoProfessor(): Promise<Contexto | null> {
  if (escolherModo() === 'memoria') {
    return lerSessaoTeste((await cookies()).get(cookieSessaoTeste)?.value) === 'professor' ? { modo: 'memoria' } : null;
  }
  const s = await obterSessao();
  const c = await criarClienteServidor();
  return s?.perfil === 'professor' && c ? { modo: 'banco', porta: new ProvasSupabase(c) } : null;
}

// Modo de teste: um aluno digitado fica na memória do processo, como o resto dos dados de demonstração.
const g = globalThis as unknown as { __lumeDigitados?: Map<string, string>; __lumeAusentes?: Set<string> };
const digitados = () => (g.__lumeDigitados ??= new Map());
const ausentes = () => (g.__lumeAusentes ??= new Set());
const chave = (avaliacaoId: string, alunoId: string) => `${avaliacaoId}:${alunoId}`;
const TESTE_SEM_CONSENTIMENTO = 2;

/** Versão determinística do modo de teste, com o mesmo papel da versão calculada no banco. */
function versaoDe(respostas: RespostaDigitada[]) {
  return 'mem:' + createHash('sha256')
    .update(JSON.stringify([...respostas].sort((a, b) => a.questaoId.localeCompare(b.questaoId))))
    .digest('hex');
}

export type LeituraDasRespostas =
  | { ok: true; dados: RespostasDigitadas }
  | { ok: false; motivo: 'sem_funcao' | 'indisponivel' };

/** Respostas já salvas e a versão que a tela carregou. Sem a função nova, a tela avisa e não grava. */
export async function lerRespostasDigitadas(c: Contexto, avaliacaoId: string, alunoId: string, questoes: QuestaoDigitavel[]): Promise<LeituraDasRespostas> {
  if (c.modo === 'banco') {
    try { return { ok: true, dados: await c.porta.respostasDigitadas(avaliacaoId, alunoId) }; }
    catch (e) {
      if (e instanceof ErroDoBancoProvas && e.funcaoAusente) return { ok: false, motivo: 'sem_funcao' };
      return { ok: false, motivo: 'indisponivel' };
    }
  }
  const bruto = digitados().get(chave(avaliacaoId, alunoId));
  const salvas = bruto ? JSON.parse(bruto) as RespostaDigitada[] : [];
  const porId = new Map(salvas.map(r => [r.questaoId, r.lida]));
  const respostas: RespostaAtual[] = questoes
    .filter(q => porId.has(q.id))
    .map(q => ({ questaoId: q.id, numero: q.numero, lida: porId.get(q.id) ?? '', fonte: 'professor' }));
  return { ok: true, dados: { versao: versaoDe(salvas), notaFechada: false, respostas } };
}

export async function alunosSemFolha(c: Contexto, avaliacaoId: string, questoes: number): Promise<AlunosSemFolha> {
  if (c.modo === 'banco') return c.porta.alunosSemFolha(avaliacaoId);
  return {
    questoes, semConsentimento: TESTE_SEM_CONSENTIMENTO,
    alunos: ALUNOS_TESTE.slice(0, 3).map(a => ({
      alunoId: a.id, nome: a.nome, notaFechada: false, temNota: false,
      digitado: digitados().has(chave(avaliacaoId, a.id)), ausente: ausentes().has(chave(avaliacaoId, a.id)),
    })),
  };
}

export type ResultadoGravacao = ResultadoDigitacao | 'sem_funcao' | ErroDoBancoProvas['motivo'];

export async function gravarDigitacao(c: Contexto, avaliacaoId: string, alunoId: string, respostas: RespostaDigitada[], versao: string, confirmarBranco: number): Promise<ResultadoGravacao> {
  if (c.modo === 'banco') {
    try { return await c.porta.digitarRespostas({ avaliacaoId, alunoId, respostas, versao, confirmarBranco }); }
    catch (e) {
      if (e instanceof ErroDoBancoProvas && e.funcaoAusente) return 'sem_funcao';
      return e instanceof ErroDoBancoProvas ? e.motivo : 'indisponivel';
    }
  }
  if (!ALUNOS_TESTE.slice(0, 3).some(a => a.id === alunoId)) return 'sem_acesso';
  const k = chave(avaliacaoId, alunoId); const novo = JSON.stringify(respostas);
  const antes = digitados().get(k);
  const salvas = antes ? JSON.parse(antes) as RespostaDigitada[] : [];
  if (versao !== versaoDe(salvas)) return 'conflito';
  const apagaria = respostas.filter(r => (salvas.find(s => s.questaoId === r.questaoId)?.lida ?? '').trim() !== '' && r.lida.trim() === '').length;
  if (apagaria > 0 && confirmarBranco !== apagaria) return 'branco_nao_confirmado';
  digitados().set(k, novo);
  // Resposta digitada e ausência não convivem: a resposta vale e a marca cai.
  ausentes().delete(k);
  return antes === undefined ? 'criada' : antes === novo ? 'sem_mudanca' : 'atualizada';
}

export type ResultadoAusencia = ResultadoMarcarAusente | ResultadoDesmarcarAusente | 'sem_acesso' | 'sem_funcao' | 'segunda_chamada_feita' | 'aluno_fora_da_lista' | 'indisponivel';

/** Marcar/desfazer ausente. O banco confere turma, matrícula e conflitos; a memória imita. */
export async function marcarAusente(c: Contexto, avaliacaoId: string, alunoId: string): Promise<ResultadoAusencia> {
  if (c.modo === 'banco') {
    try { return await c.porta.marcarAusente({ avaliacaoId, alunoId }); }
    catch (e) {
      if (e instanceof ErroDoBancoProvas && e.funcaoAusente) return 'sem_funcao';
      return e instanceof ErroDoBancoProvas && (['sem_acesso', 'segunda_chamada_feita', 'aluno_fora_da_lista'] as const).find(m => m === e.motivo) || 'indisponivel';
    }
  }
  if (!ALUNOS_TESTE.slice(0, 3).some(a => a.id === alunoId)) return 'sem_acesso';
  const k = chave(avaliacaoId, alunoId);
  if (ausentes().has(k)) return 'ja_ausente';
  if (digitados().has(k)) return 'tem_respostas';
  ausentes().add(k);
  return 'marcada';
}

export async function desmarcarAusente(c: Contexto, avaliacaoId: string, alunoId: string): Promise<ResultadoAusencia> {
  if (c.modo === 'banco') {
    try { return await c.porta.desmarcarAusente({ avaliacaoId, alunoId }); }
    catch (e) {
      if (e instanceof ErroDoBancoProvas && e.funcaoAusente) return 'sem_funcao';
      return e instanceof ErroDoBancoProvas && (['sem_acesso', 'segunda_chamada_feita', 'aluno_fora_da_lista'] as const).find(m => m === e.motivo) || 'indisponivel';
    }
  }
  if (!ALUNOS_TESTE.slice(0, 3).some(a => a.id === alunoId)) return 'sem_acesso';
  const k = chave(avaliacaoId, alunoId);
  return ausentes().delete(k) ? 'desmarcada' : 'nao_ausente';
}
