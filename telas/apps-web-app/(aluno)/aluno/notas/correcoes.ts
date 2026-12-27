import { criarLeituraCorrecoes } from '../../../../lib/correcao/leitura';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { NotaDetalhada } from './dados';
/** Só a data retorna para a tela do aluno; justificativa e histórico nunca são consultados. */
export async function acrescentarDatas(cliente: SupabaseClient, notas: NotaDetalhada[]) {
  try {
    const datas = await criarLeituraCorrecoes(cliente).datasDoAluno();
    return { notas: notas.map(n => ({ ...n, corrigidaEm: datas.find(d => d.avaliacao_id === n.avaliacaoId)?.corrigida_em })) };
  } catch { return { notas, aviso: 'A data das correções está indisponível agora. Suas notas continuam disponíveis.' }; }
}
import { criarServicoAnulacao, type AnulacaoDoAluno } from '../../../../../../packages/server/src/anulacao/servico';
/** Só o que foi anulado e quando; justificativa e autor nunca chegam ao aluno. */
export async function lerAnulacoes(cliente: SupabaseClient): Promise<AnulacaoDoAluno[]> {
  try { return await criarServicoAnulacao(cliente).doAluno(); } catch { return []; }
}
