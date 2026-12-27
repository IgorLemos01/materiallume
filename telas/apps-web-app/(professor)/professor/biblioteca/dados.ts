import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';

export const Consulta = z.object({
  tipo: z.enum(['bncc', 'componente']),
  termo: z.string().trim().min(1).max(80),
}).superRefine((valor, ctx) => {
  if (valor.tipo === 'bncc' && !/^(EI|EF|EM)[0-9]{2}[A-Z0-9]{0,6}$/.test(valor.termo.toUpperCase()))
    ctx.addIssue({ code: 'custom', message: 'Informe um código BNCC válido, como EF05MA03.' });
});
const Item = z.object({
  id: z.string(), titulo: z.string(), fonte: z.string(),
  url_origem: z.url().refine(url => url.startsWith('https://')),
  licenca: z.string(), licenca_trecho: z.string(), atribuicao: z.string().nullable(),
});
export type ItemBiblioteca = z.infer<typeof Item>;

export async function buscar(cliente: SupabaseClient, consulta: z.infer<typeof Consulta>): Promise<ItemBiblioteca[]> {
  consulta = Consulta.parse(consulta);
  const bncc = consulta.tipo === 'bncc';
  const { data, error } = await cliente.rpc(bncc ? 'biblioteca_buscar_bncc' : 'biblioteca_buscar_componente',
    bncc ? { p_codigo: consulta.termo.toUpperCase() } : { p_componente: consulta.termo });
  if (error) throw new Error('busca indisponível');
  const linhas = z.array(z.object({ item_id: z.string() })).parse(data);
  const ids = [...new Set(linhas.map(linha => linha.item_id))];
  if (!ids.length) return [];
  const resultado = await cliente.rpc('biblioteca_itens', { p_ids: ids });
  if (resultado.error) throw new Error('metadados indisponíveis');
  return z.array(Item).parse(resultado.data);
}

