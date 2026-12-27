'use server';
import { z } from 'zod';
import { obterSessao, criarClienteServidor } from '../../../../../lib/sessao/servidor';
import { criarCorrecao, CorrecaoIndisponivel } from '../../../../../lib/correcao/correcao';
import { criarLeituraCorrecoes, type Cursor } from '../../../../../lib/correcao/leitura';
import { criarRepositorioProvas } from '../../../../../lib/professor/provas';
import { criarServicoAnulacao } from '../../../../../../../packages/server/src/anulacao/servico';

class SemPermissao extends Error {}
async function acesso() {
  const s = await obterSessao();
  if (s?.perfil !== 'professor') throw new SemPermissao('Sem permissão. Entre com seu perfil de professor.');
  const cliente = await criarClienteServidor();
  if (!cliente) throw new Error('Conexão indisponível.');
  return { cliente, usuario: s.usuarioId };
}
const mensagem = (e: unknown) => e instanceof CorrecaoIndisponivel || e instanceof SemPermissao ? e.message : 'Não foi possível concluir. Confira os dados e tente novamente.';
export async function corrigirPublicada(entrada: unknown) {
  try { const { cliente } = await acesso(); return await criarCorrecao(cliente).corrigir(entrada); }
  catch (e) { return { ok: false, resultado: e instanceof SemPermissao ? 'sem_permissao' : 'erro', texto: mensagem(e) }; }
}
export async function carregarCorrecao(avaliacaoId: string, alunoId: string) {
  try {
    z.uuid().parse(avaliacaoId); z.uuid().parse(alunoId);
    const { cliente, usuario } = await acesso();
    const prova = await criarRepositorioProvas(cliente, usuario).carregarProva(avaliacaoId, { nomes: true });
    if (!prova) return { erro: 'Sem permissão para esta avaliação. Você precisa de lotação vigente na turma e na disciplina da prova.' };
    const nota = prova.notas.find(n => n.alunoId === alunoId);
    if (nota?.estado !== 'publicada' && !prova.ausentes.includes(alunoId)) return { erro: 'Só nota publicada ou ausência se corrige aqui.' };
    return { prova };
  } catch (e) { return { erro: e instanceof SemPermissao ? e.message : 'Não foi possível carregar esta nota. Tente novamente.' }; }
}
export async function historicoCorrecao(avaliacaoId: string, alunoId: string, turmaId: string, cursor?: Cursor) {
  try {
    z.uuid().parse(avaliacaoId); z.uuid().parse(alunoId); z.uuid().parse(turmaId);
    if (cursor) z.object({ depoisEm: z.iso.datetime({ offset: true }), depoisId: z.uuid() }).parse(cursor);
    const { cliente } = await acesso();
    // Cursor da RPC: cada página tem no máximo 50 itens. Mantém o cursor mesmo quando o filtro local não acha itens.
    const pagina = await criarLeituraCorrecoes(cliente).professor(turmaId, cursor);
    return { itens: pagina.itens.filter(i => i.avaliacaoId === avaliacaoId && i.alunoId === alunoId), proximo: pagina.proximo };
  } catch (e) { return { erro: mensagem(e) }; }
}

// Anulação de questão ou prova: o professor só pede; a direção decide (0094).
const PedidoAnulacao = z.object({ avaliacaoId: z.uuid(), questaoId: z.uuid().optional(), pedido: z.uuid(), justificativa: z.string().trim().min(10).max(500) });
const textosAnulacao: Record<string, string> = {
  pedida: 'Pedido enviado à direção. Nada muda até a aprovação.', repetida: 'Este pedido já foi enviado.',
  ja_pendente: 'Já existe um pedido aguardando a direção.', ja_anulada: 'Isto já foi anulado.',
  nao_publicada: 'A prova ainda não tem notas publicadas.', notas_em_andamento: 'Há notas desta prova em andamento. Publique todas antes.',
  questao_escrita: 'Questão escrita não pode ser anulada sozinha. Peça a anulação da prova inteira.', ultima_questao: 'Não dá para anular a última questão. Peça a anulação da prova.',
};
export async function pedirAnulacao(entrada: unknown) {
  const e = PedidoAnulacao.safeParse(entrada);
  if (!e.success) return { ok: false, texto: 'Confira a justificativa (10 a 500 letras).' };
  try {
    const { cliente } = await acesso();
    const r = await criarServicoAnulacao(cliente).pedir(e.data);
    return { ok: r.resultado === 'pedida' || r.resultado === 'repetida', texto: textosAnulacao[r.resultado]! };
  } catch (x) { return { ok: false, texto: x instanceof SemPermissao ? x.message : 'Não foi possível enviar o pedido. Tente novamente.' }; }
}
export async function carregarAnulacoes(avaliacaoId: string) {
  try {
    z.uuid().parse(avaliacaoId);
    const { cliente, usuario } = await acesso();
    const prova = await criarRepositorioProvas(cliente, usuario).carregarProva(avaliacaoId);
    if (!prova) return { erro: 'Sem permissão para esta avaliação.' };
    const itens = await criarServicoAnulacao(cliente).listaProfessor(avaliacaoId);
    return { itens, questoes: prova.questoes.filter(q => q.tipo === 'objetiva').map(q => ({ id: q.id, numero: q.numero })) };
  } catch (x) { return { erro: x instanceof SemPermissao ? x.message : 'Não foi possível carregar os pedidos.' }; }
}
