'use server';
import { contextoClassroom } from '../../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../../lib/sessao-teste';
import { DesligamentoEquipeSchema } from '../../../../../../../packages/contracts/src/desligamento-equipe';
import { carregar, semProfessor, FalhaDesligamento } from './dados';
import { FormSchema, mensagemErro, type Estado } from './modelo';
export async function desligar(anterior: Estado, form: FormData): Promise<Estado> {
  if (anterior.sucesso) return anterior;
  const entrada = FormSchema.safeParse(Object.fromEntries(form));
  if (!entrada.success) return { mensagem: 'Confira o motivo, o nome e a data em DD/MM/AAAA.' };
  const { confirmacao, ...p } = entrada.data;
  const pedido = DesligamentoEquipeSchema.parse(p);
  if (modoTesteAtivo()) return (await import('./teste')).desligar(entrada.data);
  const ctx = await contextoClassroom();
  if (!ctx) return { mensagem: mensagemErro('42501') };
  try {
    // Uma resposta perdida pode ter removido o vínculo. Reconhece só evento do próprio ator/pedido.
    const repetido = await ctx.cliente.from('equipe_desligamentos').select('id,vinculo_id,data,motivo,substituto_id').eq('ator_id',ctx.sessao.usuarioId).eq('pedido',p.pedido).maybeSingle();
    if (repetido.error) return { mensagem: mensagemErro(repetido.error.code === '42P01' ? '42883' : repetido.error.code) };
    if (repetido.data) {
      const e = repetido.data;
      if (e.vinculo_id !== p.vinculoId || e.data !== p.data || e.motivo !== p.motivo || e.substituto_id !== (p.substitutoId ?? null)) return { mensagem: mensagemErro('22023') };
      return { sucesso: true, evento: e.id, resultadoPendente: true, mensagem: 'Desligamento confirmado. Este pedido já havia sido concluído.' };
    }
    const { previa } = await carregar(p.vinculoId);
    if (confirmacao !== previa.nome) return { mensagem: 'Escreva o nome exatamente como aparece na conferência.' };
    if (p.data > previa.hoje) return { mensagem: 'A data não pode estar no futuro. Desligamento não é agendamento.' };
    const r = await ctx.cliente.rpc('equipe_desligar', { p_vinculo: pedido.vinculoId, p_data: pedido.data, p_motivo: pedido.motivo, p_pedido: pedido.pedido, p_substituto: pedido.substitutoId ?? null });
    if (r.error) return { mensagem: mensagemErro(r.error.code) };
    try { return { sucesso: true, evento: r.data, mensagem: 'Desligamento confirmado.', semProfessor: await semProfessor(previa) }; }
    catch { return { sucesso: true, evento: r.data, mensagem: 'Desligamento confirmado.', resultadoPendente: true }; }
  } catch (e) { return { mensagem: e instanceof FalhaDesligamento ? e.message : 'Não foi possível conferir o pedido. Repita este mesmo pedido para consultar a confirmação.' }; }
}
