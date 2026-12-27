import { z } from 'zod';
import { lerTodas } from '../../../../../lib/leitura/paginas';
import { mensagemDe } from '../../copiloto/dados';
import { contextoNova } from '../nova/dados';
import { cadernoGuardado, dataBr, lerLinha, type ProvaCaderno } from './dominio';

export type Leitura =
  | { ok: true; prova: ProvaCaderno; guardado: boolean }
  | { ok: false; mensagem: string };

const DEMO: ProvaCaderno = { titulo: 'Prova de demonstração', disciplina: 'Matemática', data: '10/03/2027', questoes: [
  { numero: 1, tipo: 'objetiva', enunciado: 'Quanto é 1 + 1?', alternativas: { A: '1', B: '2', C: '3', D: '4', E: '5' }, gabarito: 'B' },
  { numero: 2, tipo: 'escrita', enunciado: 'Explique como você chegou ao resultado.', alternativas: null, gabarito: 'Soma de duas unidades.' },
] };

/** Lê a prova salva com a sessão do professor (RLS) e confere a turma. O gabarito só vem se for pedido. */
export async function lerCaderno(entrada: unknown, comGabarito: boolean): Promise<Leitura> {
  const id = z.uuid().safeParse(entrada);
  if (!id.success) return { ok: false, mensagem: 'Prova inválida.' };
  try {
    const c = await contextoNova();
    if (!c.cliente) return { ok: true, prova: DEMO, guardado: true }; // modo de teste: sem banco
    const av = await c.cliente.from('avaliacoes').select('titulo, disciplina, data, turma_id').eq('id', id.data).maybeSingle();
    const a = av.data;
    if (av.error || !a || !c.turmas.some(t => t.id === a.turma_id && t.disciplinas.some(d => d.trim().toLowerCase() === a.disciplina.trim().toLowerCase()))) return { ok: false, mensagem: 'Você não tem acesso a esta prova. Confira sua lotação na turma e na disciplina.' };
    const cliente = c.cliente;
    let linhas: unknown[];
    try {
      linhas = await lerTodas<unknown>((inicio, fim) => cliente.from('questoes').select(`id, numero, tipo, enunciado, alternativas${comGabarito ? ', gabarito' : ''}`, { count: 'exact' })
        .eq('avaliacao_id', id.data).order('numero').order('id').range(inicio, fim), l => (l as { id: string }).id);
    } catch {
      // Sem as colunas do caderno (migração 0046 ainda não aplicada), só esta tela avisa.
      return { ok: false, mensagem: 'O caderno não está disponível agora. Tente de novo. As folhas de resposta continuam funcionando.' };
    }
    const prova = { titulo: a.titulo, disciplina: a.disciplina, data: dataBr(a.data), questoes: (linhas as Parameters<typeof lerLinha>[0][]).map(lerLinha) };
    return { ok: true, prova, guardado: cadernoGuardado(prova) };
  } catch (e) { return { ok: false, mensagem: mensagemDe(e, 'Não foi possível abrir o caderno.') }; }
}
