'use server';
import { z } from 'zod';
import { responderCopiloto, MENSAGENS } from '../../../../lib/ia/servico';
import { aplicarResposta } from '../../../../../../packages/ia/src/guardrails/copiloto';
import { PlanoSchema } from '../../../../../../packages/ia/src/guardrails/copiloto-tipos';
import { lerTurma, mensagemDe } from './dados';
import { AVISOS, CODIGO_BNCC, LIMITE_TEMAS, materialDosTemas, ordenarTemas, planoCitaAluno, type PlanoSalvo, type TemaCronograma } from './dominio';
import { conteudoCitaAluno } from '../conteudo/dominio';
import { repositorio } from '../conteudo/repositorio';
import { arquivarPlano, listarPlanos, nomesDosAlunos, salvarPlano } from './planos';

const Pedido = z.object({
  turmaId: z.uuid(), materia: z.string().trim().min(1).max(100), conteudo: z.string().trim().min(1).max(2000),
  codigos: z.array(z.string().trim().toUpperCase().regex(CODIGO_BNCC)).max(20).optional(),
  temaIds: z.array(z.uuid()).max(LIMITE_TEMAS).optional(),
});
/** O navegador manda só ids; tema, habilidade e material saem do banco, pela sessão do professor. */
export async function temasDoCronograma(turmaId: unknown, materia: unknown): Promise<{ ok: true; temas: TemaCronograma[] } | { ok: false; mensagem: string }> {
  const p = z.object({ turmaId: z.uuid(), materia: z.string().trim().min(1).max(100) }).safeParse({ turmaId, materia });
  if (!p.success) return { ok: false, mensagem: 'Informe a turma e o componente curricular.' };
  try { return { ok: true, temas: ordenarTemas(await (await repositorio(p.data.turmaId)).listar(p.data.materia)) }; }
  catch { return { ok: false, mensagem: 'Não foi possível carregar o cronograma. Tente novamente.' }; }
}
export async function gerar(entrada: unknown) {
  const p = Pedido.safeParse(entrada);
  if (!p.success) return { ok: false as const, mensagem: MENSAGENS.pedido_invalido };
  try {
    const c = await lerTurma(p.data.turmaId);
    let material = '';
    const ids = [...new Set(p.data.temaIds ?? [])];
    const habilidadesDoCronograma: string[] = [];
    if (ids.length) {
      const itens = await (await repositorio(p.data.turmaId)).porIds(ids);
      if (itens.length !== ids.length) return { ok: false as const, mensagem: 'Um dos temas não está mais no cronograma. Atualize a lista.' };
      // Mesma checagem de nome de aluno do cadastro; sem a lista completa, falha fechada.
      const nomes = await nomesDosAlunos();
      if (itens.some(i => conteudoCitaAluno(i, nomes))) return { ok: false as const, mensagem: 'O material cita um aluno. Tire o nome no cronograma e tente de novo.' };
      material = materialDosTemas(itens);
      for (const i of itens) if (i.habilidade) habilidadesDoCronograma.push(i.habilidade);
    }
    const codigos = [...new Set(p.data.codigos?.length ? p.data.codigos : [...habilidadesDoCronograma, ...c.habilidades.map(h => h.codigo)])];
    return await responderCopiloto({ tipo: 'plano', turma: c.turma.nome, materia: p.data.materia, conteudoProgramatico: p.data.conteudo, codigosBncc: codigos, catalogo: c.catalogo, ...(material ? { material } : {}) });
  } catch (e) { return { ok: false as const, mensagem: mensagemDe(e, MENSAGENS.indisponivel) }; }
}
export async function resumir(turmaId: string) {
  if (!z.uuid().safeParse(turmaId).success) return { ok: false as const, mensagem: MENSAGENS.pedido_invalido };
  try {
    const c = await lerTurma(turmaId);
    return await responderCopiloto({ tipo: 'resumo', turma: c.turma.nome, habilidades: c.habilidades, catalogo: c.catalogo });
  } catch (e) { return { ok: false as const, mensagem: mensagemDe(e, MENSAGENS.indisponivel) }; }
}

/** Aprovar = gravar. Só responde ok depois que o banco confirmou. */
export async function aprovar(turmaId: string, planoId: string, entrada: unknown) {
  const plano = PlanoSchema.safeParse(entrada);
  if (!z.uuid().safeParse(turmaId).success || !z.uuid().safeParse(planoId).success || !plano.success) return { ok: false as const, mensagem: MENSAGENS.pedido_invalido };
  let c: Awaited<ReturnType<typeof lerTurma>>;
  try {
    c = await lerTurma(turmaId);
    await aplicarResposta({ turma: c.turma.nome, materia: '', conteudoProgramatico: '', codigosBncc: plano.data.codigosBncc, catalogo: c.catalogo }, plano.data, { acao: 'alterar', plano: plano.data }, { escolaId: '', rotear: async () => { throw new Error('Sem geração na aprovação'); } });
  } catch { return { ok: false as const, mensagem: MENSAGENS.pedido_invalido }; }
  try {
    if (planoCitaAluno(plano.data, await nomesDosAlunos())) return { ok: false as const, mensagem: AVISOS.nome };
    const r = await salvarPlano(turmaId, planoId, plano.data);
    return { ok: true as const, versao: r.versao, novo: r.novo };
  } catch (e) { return { ok: false as const, mensagem: e instanceof Error && e.message === 'arquivado' ? AVISOS.arquivado : AVISOS.salvar }; }
}

export async function meusPlanos(turmaId: string): Promise<{ ok: true; planos: PlanoSalvo[] } | { ok: false; mensagem: string }> {
  if (!z.uuid().safeParse(turmaId).success) return { ok: false, mensagem: MENSAGENS.pedido_invalido };
  try {
    await lerTurma(turmaId);
    return { ok: true, planos: await listarPlanos(turmaId) };
  } catch { return { ok: false, mensagem: AVISOS.listar }; }
}

export async function arquivar(planoId: string) {
  if (!z.uuid().safeParse(planoId).success) return { ok: false as const, mensagem: MENSAGENS.pedido_invalido };
  try {
    await arquivarPlano(planoId);
    return { ok: true as const };
  } catch { return { ok: false as const, mensagem: AVISOS.arquivar }; }
}
