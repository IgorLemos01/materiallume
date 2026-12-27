'use server';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { revalidatePath } from 'next/cache';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { PedidoSchema, type Estado } from './modelo';
export async function salvar(_anterior: Estado, form: FormData): Promise<Estado> {
  const teste = modoTesteAtivo();
  const contexto = teste ? null : await contextoClassroom();
  if (!teste && !contexto) return { mensagem: 'Sem permissão. Confirme sua sessão e a autenticação em duas etapas.' };
  const entrada = Object.fromEntries(form);
  const pedido = PedidoSchema.safeParse({ ...entrada, finalidades: form.getAll('finalidades') });
  if (!pedido.success) return { mensagem: 'Confira os campos, a data DD/MM/AAAA e as finalidades. Para revogar, marque a confirmação.' };
  if (teste) {
    try {
      const { gravarTeste } = await import('./teste');
      await gravarTeste(pedido.data);
      revalidatePath('/gestao/consentimentos');
      return { mensagem: pedido.data.acao === 'registrar' ? 'Consentimento registrado.' : 'Consentimento revogado. O bloqueio já está em vigor.', sucesso: true };
    } catch { return { mensagem: 'Sem permissão para este registro.' }; }
  }
  const { error } = await contexto!.cliente.rpc('gestao_consentimentos_gravar', { p: pedido.data });
  if (error) return { mensagem: error.code === '42501' ? 'Sem permissão para este registro.' : 'Não foi possível salvar. Confira a data: a concessão deve ser posterior ao último registro e não pode ser futura. Tente novamente.' };
  revalidatePath('/gestao/consentimentos');
  return { mensagem: pedido.data.acao === 'registrar' ? 'Consentimento registrado.' : 'Consentimento revogado. O bloqueio já está em vigor.', sucesso: true };
}
