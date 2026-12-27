import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { lerTodas } from '../../../../lib/leitura/paginas';

const Escola = z.object({ escola_id: z.uuid(), escola: z.string(), total: z.number().int().nonnegative() });
export type Contagem =
  | { estado: 'pronto'; tipo: 'nao-vistas' | 'total'; escolas: z.infer<typeof Escola>[] }
  | { estado: 'indisponivel' | 'erro' | 'sem-permissao' };
class Indisponivel extends Error {}
function conferir<T extends { error: { code?: string } | null }>(r: T): T {
  if (['PGRST202', '42883'].includes(r.error?.code ?? '')) throw new Indisponivel();
  return r;
}

/** Só as RPCs agregadas da 0078: nunca consulta aluno, justificativa ou histórico. */
export async function lerContagem(cliente: SupabaseClient, perfil: string, escolaId: string | null): Promise<Contagem> {
  if (!['direcao', 'secretaria'].includes(perfil)) return { estado: 'sem-permissao' };
  try {
    if (perfil === 'secretaria') {
      const escolas = await lerTodas<z.infer<typeof Escola>>(async (de, ate) => conferir(await cliente
        .rpc('notas_correcoes_contagem_rede', {}, { count: 'exact' }).order('escola_id').range(de, ate)), e => e.escola_id);
      return { estado: 'pronto', tipo: 'total', escolas: z.array(Escola).parse(escolas) };
    }
    if (!z.uuid().safeParse(escolaId).success) return { estado: 'sem-permissao' };
    const r = conferir(await cliente.rpc('notas_correcoes_nao_vistas', { p_escola: escolaId }));
    if (r.error) throw new Error('Falha na contagem');
    return { estado: 'pronto', tipo: 'nao-vistas', escolas: [{ escola_id: escolaId!, escola: 'Sua escola', total: z.number().int().nonnegative().parse(r.data) }] };
  } catch (erro) {
    return { estado: erro instanceof Indisponivel ? 'indisponivel' : 'erro' };
  }
}
