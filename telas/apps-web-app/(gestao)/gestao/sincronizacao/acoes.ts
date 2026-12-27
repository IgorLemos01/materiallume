'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { mensagemErro } from './modelo';
export type Estado = { mensagem: string; sucesso?: boolean };
/** Marca como resolvido. Repetir é inofensivo; nada é apagado. */
export async function resolver(_: Estado, form: FormData): Promise<Estado> {
  const id = z.uuid().safeParse(form.get('id'));
  if (!id.success) return { mensagem: 'Registro inválido. Atualize a página.' };
  if (modoTesteAtivo()) return (await import('./teste')).resolver(id.data);
  const ctx = await contextoClassroom();
  if (!ctx) return { mensagem: mensagemErro('42501') };
  const r = await ctx.cliente.rpc('sincronizacao_recusa_resolver', { p_id: id.data });
  if (r.error) return { mensagem: mensagemErro(r.error.code) };
  revalidatePath('/gestao/sincronizacao');
  return { mensagem: 'Marcado como resolvido.', sucesso: true };
}
