'use server';
import { lerTodas } from '../../../../lib/leitura/paginas';
import { criarFechamento, FechamentoIndisponivel } from '../../../../lib/professor/fechamento';
import { obterSessao, criarClienteServidor } from '../../../../lib/sessao/servidor';
import { criarRepositorioProvas, ErroProfessor, NotaAlterada, type ProvaDoBanco, type ResumoProva } from '../../../../lib/professor/provas';

export type ResultadoProvas = { dados?: ProvaDoBanco[]; erro?: string };
export type ResultadoLista = { lista?: ResumoProva[]; erro?: string };
/** `revisada`: a correção foi gravada; a tela troca só aquela resposta, sem recarregar a prova a cada Enter. */
export type ResultadoProva = { prova?: ProvaDoBanco; revisada?: true; erro?: string };
const ERRO = 'Não foi possível concluir. Atualize os dados e tente novamente.';

async function repositorio() {
  const sessao = await obterSessao();
  if (!sessao || sessao.perfil !== 'professor') return { erro: 'Sem permissão. Entre com seu perfil de professor.' } as const;
  const cliente = await criarClienteServidor();
  if (!cliente) return { erro: 'Conexão indisponível.' } as const;
  return { repo: criarRepositorioProvas(cliente, sessao.usuarioId) } as const;
}
/** Todas as provas completas: resultados e criação. A tela de revisão usa as duas funções abaixo. */
export async function consultarProvas(): Promise<ResultadoProvas> {
  try {
    const r = await repositorio();
    if ('erro' in r) return { erro: r.erro };
    return { dados: await r.repo.listar() };
  } catch (e) { return { erro: e instanceof ErroProfessor ? e.message : ERRO }; }
}
/** Lista leve de avaliações, sem respostas. */
export async function consultarLista(): Promise<ResultadoLista> {
  try {
    const r = await repositorio();
    if ('erro' in r) return { erro: r.erro };
    return { lista: await r.repo.listarProvas() };
  } catch (e) { return { erro: e instanceof ErroProfessor ? e.message : ERRO }; }
}
/** Dados de uma prova; com comando, executa e devolve a prova do próprio comando. Cada chamada autentica de novo. */
export async function consultarProva(avaliacaoId: string, comando?: unknown): Promise<ResultadoProva> {
  try {
    const r = await repositorio();
    if ('erro' in r) return { erro: r.erro };
    if (comando !== undefined) {
      try { await r.repo.executar({ ...(comando as object), avaliacaoId }); }
      catch (e) {
        if (!(e instanceof NotaAlterada)) throw e;
        const prova = await r.repo.carregarProva(avaliacaoId, { nomes: true });
        return { ...(prova ? { prova } : {}), erro: e.message };
      }
    }
    if ((comando as { acao?: unknown } | undefined)?.acao === 'revisar') return { revisada: true };
    const prova = await r.repo.carregarProva(avaliacaoId, { nomes: true });
    return prova ? { prova } : { erro: 'Sem permissão para esta avaliação. Você precisa de lotação vigente na turma e na disciplina da prova.' };
  } catch (e) { return { erro: e instanceof ErroProfessor ? e.message : ERRO }; }
}

/** A mesma sessão autenticada e RLS da revisão individual; nunca service_role. */
export async function consultarFechamento(avaliacaoId: string) {
  try {
    const r = await repositorio();
    if ('erro' in r) return { erro: r.erro };
    const cliente = await criarClienteServidor();
    if (!cliente) return { erro: 'Conexão indisponível.' };
    return { linhas: await criarFechamento(cliente).resumo(avaliacaoId) };
  } catch (e) { return { erro: e instanceof FechamentoIndisponivel ? e.message : ERRO }; }
}
export async function fecharNotas(entrada: unknown) {
  try {
    const r = await repositorio();
    if ('erro' in r) return { erro: r.erro };
    const cliente = await criarClienteServidor();
    if (!cliente) return { erro: 'Conexão indisponível.' };
    return { resultados: await criarFechamento(cliente).executar(entrada) };
  } catch { return { erro: ERRO }; }
}

/** Histórico só de acréscimo; a política do banco repete turma e disciplina. */
export async function consultarAtuacoes(avaliacaoId: string) {
  try {
    const { z } = await import('zod');
    z.uuid().parse(avaliacaoId);
    const s = await obterSessao();
    const c = await criarClienteServidor();
    if (s?.perfil !== 'professor' || !c) return { erro: 'sem_permissao' };
    // Todas as páginas: uma turma inteira passa de 100 registros; leitura parcial vira erro, não lista cortada.
    const data = await lerTodas((de, ate) => c.from('gestao_prova_auditoria').select('id,perfil,ocorrido_em,dia_escola,motivo,acao:pedido->>acao', { count: 'exact' })
      .eq('avaliacao_id',avaliacaoId).eq('houve_mudanca',true).in('pedido->>acao',['digitar','confirmar','ausente','corrigir'])
      .order('ocorrido_em',{ascending:false}).order('id').range(de, ate), (r: { id: string }) => r.id);
    return { dados: z.array(z.object({id:z.uuid(),perfil:z.enum(['direcao','coordenacao']),ocorrido_em:z.string(),dia_escola:z.string(),motivo:z.string(),acao:z.string()})).parse(data) };
  } catch { return { erro: 'indisponivel' }; }
}

/** Quem faltou e ainda não tem segunda chamada. Só leitura; nada é criado aqui. Prova que não é regular não sugere nada. */
export async function consultarFaltosos(avaliacaoId: string) {
  try {
    const { z } = await import('zod');
    z.uuid().parse(avaliacaoId);
    const s = await obterSessao();
    const c = await criarClienteServidor();
    if (s?.perfil !== 'professor' || !c) return { erro: 'sem_permissao' as const };
    const { lerAusentesDaProva } = await import('../../../../../../packages/server/src/segunda-chamada/servico');
    try {
      const r = await lerAusentesDaProva(c, { avaliacaoId });
      return { nomes: r.semSegundaChamada.map(a => ({ id: a.alunoId, nome: a.nome })) };
    } catch (e) {
      // Prova que não é regular (a própria segunda chamada) não sugere nada.
      if ((e as { codigo?: string }).codigo === 'aluno_nao_pode_entrar') return { nomes: [] };
      throw e;
    }
  } catch { return { erro: 'indisponivel' as const }; }
}

/** Dados para a tela "Gerar segunda chamada": origem e quem faltou. Sem nota nem motivo de falta. */
export async function prepararSegundaChamada(origemId: string) {
  try {
    const r = await repositorio();
    if ('erro' in r) return { erro: r.erro };
    const prova = await r.repo.carregarProva(origemId, { nomes: true });
    if (!prova) return { erro: 'Sem permissão para esta avaliação.' };
    const f = await consultarFaltosos(origemId);
    if ('erro' in f) return { erro: 'Não foi possível ver quem faltou.' };
    return {
      origem: { id: prova.avaliacao.id, turmaId: prova.avaliacao.turmaId, titulo: prova.avaliacao.titulo, disciplina: prova.avaliacao.disciplina, data: prova.avaliacao.data,
        questoes: prova.questoes.map(q => ({ numero: q.numero, tipo: q.tipo, peso: q.peso, habilidade: q.habilidade })) },
      faltosos: f.nomes ?? [],
    };
  } catch { return { erro: ERRO }; }
}

/** Cria a segunda chamada só depois do clique do professor. O número da prova vem da tela (idempotência). */
export async function gerarSegundaChamada(entrada: unknown) {
  try {
    const s = await obterSessao();
    const c = await criarClienteServidor();
    if (s?.perfil !== 'professor' || !c) return { erro: 'Sem permissão.' };
    const { criarSegundaChamada, ErroSegundaChamada, TEXTO_ERRO_SEGUNDA_CHAMADA } = await import('../../../../../../packages/server/src/segunda-chamada/servico');
    try { const r = await criarSegundaChamada(c, entrada); return { avaliacaoId: r.avaliacaoId, criada: r.criada }; }
    catch (e) { return { erro: e instanceof ErroSegundaChamada ? TEXTO_ERRO_SEGUNDA_CHAMADA[e.codigo] : ERRO }; }
  } catch { return { erro: ERRO }; }
}

/** Provas com aluno que faltou e ainda sem segunda chamada. Lê só as provas que têm falta marcada; todas as páginas. */
export async function consultarPendentesSegundaChamada() {
  try {
    const r = await repositorio();
    if ('erro' in r) return { erro: r.erro };
    const c = await criarClienteServidor();
    if (!c) return { erro: 'Conexão indisponível.' };
    const [provas, faltas] = await Promise.all([
      r.repo.listarProvas(),
      lerTodas<{ avaliacao_id: string; aluno_id: string }>((de, ate) => c.from('ausencias_prova').select('avaliacao_id,aluno_id', { count: 'exact' })
        .order('avaliacao_id').order('aluno_id').range(de, ate), l => `${l.avaliacao_id}|${l.aluno_id}`),
    ]);
    const comFalta = new Set(faltas.map(f => f.avaliacao_id));
    const alvo = provas.filter(p => comFalta.has(p.id));
    const saida: { id: string; titulo: string; data: string; total: number }[] = [];
    for (let i = 0; i < alvo.length; i += 4) {
      const lote = await Promise.all(alvo.slice(i, i + 4).map(async p => ({ p, f: await consultarFaltosos(p.id) })));
      for (const { p, f } of lote) {
        if ('erro' in f) return { erro: 'Não foi possível ver quem faltou.' };
        if (f.nomes?.length) saida.push({ id: p.id, titulo: p.titulo, data: p.data, total: f.nomes.length });
      }
    }
    return { pendentes: saida };
  } catch { return { erro: ERRO }; }
}
