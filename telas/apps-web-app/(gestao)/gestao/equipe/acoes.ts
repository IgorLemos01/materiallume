'use server';
import { revalidatePath } from 'next/cache';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { PedidoSchema, erroRpc, type Estado } from './modelo';
export async function salvar(anterior: Estado, form: FormData): Promise<Estado> {
  const resposta = (mensagem: string, sucesso = false) => ({ mensagem, sucesso, tentativa: (anterior.tentativa ?? 0) + 1 });
  const pedido = PedidoSchema.safeParse(Object.fromEntries(form));
  if (!pedido.success) return resposta('Confira os campos e as datas em DD/MM/AAAA. Substituto precisa de data de fim.');
  const p = pedido.data;
  if (modoTesteAtivo()) {
    try { await (await import('./teste')).salvarTeste(p); }
    catch { return resposta('Não foi possível salvar. Confira o período e sua permissão.'); }
  } else {
    const contexto = await contextoClassroom();
    if (!contexto) return resposta(erroRpc('42501'));
    const { error } = await contexto.cliente.rpc('gestao_equipe_gravar', { p });
    if (error) return resposta(erroRpc(error.code));
  }
  revalidatePath('/gestao/equipe');
  return resposta(p.acao === 'lotar' ? 'Professor vinculado à turma.' : 'Data de encerramento registrada.', true);
}
