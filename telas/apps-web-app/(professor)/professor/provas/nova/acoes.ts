'use server';
import { z } from 'zod';
import { consultarProvas } from '../acoes';
import { contexto } from '../../copiloto/dados';
import { contextoNova } from './dados';
import { PedidoSchema, RetornoSchema, cabeNaFolha, ordemDaFolha, dataParaIso, lerEditor, type Folha } from './dominio';
import { impressoraDoAmbiente } from './impressao';

export type Resultado =
  | { ok: false; mensagem: string }
  | { ok: true; avaliacaoId: string; folhas: number; impressao: { ok: true; pdf: string } | { ok: false; mensagem: string } };

const SEM_IMPRESSAO = 'Prova salva. A impressão das folhas está indisponível agora.';

export async function criarProva(entrada: unknown): Promise<Resultado> {
  const p = PedidoSchema.safeParse(entrada);
  if (!p.success) return { ok: false, mensagem: p.error.issues[0]?.message ?? 'Confira os campos.' };
  const data = dataParaIso(p.data.data);
  if (!data) return { ok: false, mensagem: 'Data inválida. Use DD/MM/AAAA.' };
  const q = lerEditor(p.data.questoes);
  if (!q.ok) return { ok: false, mensagem: q.mensagem };
  if (!cabeNaFolha(q.questoes)) return { ok: false, mensagem: 'A folha permite até 20 objetivas e 2 escritas. Reduza as questões antes de salvar.' };
  if (!ordemDaFolha(q.questoes)) return { ok: false, mensagem: 'Coloque as questões objetivas antes das escritas para imprimir a folha.' };
  try {
    const c = await contextoNova();
    if (!c.turmas.some(t => t.id === p.data.turmaId && t.disciplinas.some(d => d.trim().toLowerCase() === p.data.disciplina.trim().toLowerCase())))
      return { ok: false, mensagem: 'Você só pode criar provas das suas disciplinas nesta turma.' };
    let folhas: Folha[];
    if (!c.cliente) { // modo de teste (LUME_E2E): sem banco
      folhas = [{ alunoId: '00000000-0000-4000-8000-0000000000a1', matricula: '1', nome: 'Aluno de demonstração', pagina: 1 }];
    } else {
      const { data: r, error } = await c.cliente.rpc('prova_criar', { p: { avaliacaoId: p.data.avaliacaoId, turmaId: p.data.turmaId, disciplina: p.data.disciplina, titulo: p.data.titulo, data, questoes: q.questoes } });
      if (error) return { ok: false, mensagem: error.code === '42501' ? 'Você só pode criar provas das suas disciplinas nesta turma.' : 'Não foi possível salvar a prova.' };
      const ret = RetornoSchema.safeParse(r);
      if (!ret.success) return { ok: false, mensagem: 'Não foi possível salvar a prova.' };
      folhas = ret.data.folhas;
    }
    const base = { ok: true as const, avaliacaoId: p.data.avaliacaoId, folhas: folhas.length };
    const imp = impressoraDoAmbiente();
    if (!imp.disponivel() || !cabeNaFolha(q.questoes) || !folhas.length) return { ...base, impressao: { ok: false, mensagem: SEM_IMPRESSAO } };
    const g = await imp.gerar({ avaliacaoId: p.data.avaliacaoId, objetivas: q.questoes.filter(x => x.tipo === 'objetiva').length, escritas: q.questoes.filter(x => x.tipo === 'escrita').length, folhas });
    return { ...base, impressao: g.ok ? g : { ok: false, mensagem: SEM_IMPRESSAO } };
  } catch (e) {
    return { ok: false, mensagem: e instanceof Error && e.message.startsWith('Você não') ? e.message : 'Não foi possível salvar a prova.' };
  }
}

/** Busca os dados salvos; o navegador só fornece o identificador da prova. */
export async function imprimirProva(entrada: unknown): Promise<{ ok: true; pdf: string } | { ok: false; mensagem: string }> {
  const id = z.uuid().safeParse(entrada);
  if (!id.success) return { ok: false, mensagem: 'Prova inválida.' };
  try {
    const lista = await consultarProvas();
    const prova = lista.dados?.find(p => p.avaliacao.id === id.data);
    if (!prova) return { ok: false, mensagem: 'Você não tem acesso a esta prova.' };
    if (!prova.questoes.length || !cabeNaFolha(prova.questoes)) return { ok: false, mensagem: 'A folha permite até 20 objetivas e 2 escritas.' };
    if (!ordemDaFolha([...prova.questoes].sort((a, b) => a.numero - b.numero))) return { ok: false, mensagem: 'Esta prova tem questões intercaladas. O layout exige objetivas antes das escritas.' };
    const c = await contexto();
    if (!c.cliente) return { ok: false, mensagem: 'Impressão indisponível agora.' };
    // A RPC 0038 repete a prova sem alterá-la e confere novamente a lotação do professor.
    const { data, error } = await c.cliente.rpc('prova_criar', { p: { avaliacaoId: id.data, turmaId: prova.avaliacao.turmaId } });
    const r = RetornoSchema.safeParse(data);
    if (error || !r.success) return { ok: false, mensagem: 'Não foi possível carregar as folhas.' };
    if (!r.data.folhas.length) return { ok: false, mensagem: 'A turma não tem alunos ativos.' };
    const imp = await impressoraDoAmbiente().gerar({ avaliacaoId: id.data,
      objetivas: prova.questoes.filter(q => q.tipo === 'objetiva').length,
      escritas: prova.questoes.filter(q => q.tipo === 'escrita').length, folhas: r.data.folhas });
    return imp.ok ? imp : { ok: false, mensagem: 'Impressão indisponível agora. Tente novamente depois.' };
  } catch { return { ok: false, mensagem: 'Não foi possível imprimir as folhas.' }; }
}
