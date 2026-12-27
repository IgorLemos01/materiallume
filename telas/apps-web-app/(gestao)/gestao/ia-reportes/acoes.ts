'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { contexto } from './dados';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
const Entrada = z.object({ id: z.uuid(), situacao: z.enum(['novo', 'visto', 'resolvido']), observacao: z.string().trim().max(300) });
export async function salvar(entrada: unknown) {
  const p = Entrada.safeParse(entrada);
  if (!p.success) return { ok: false, mensagem: 'Confira a situação e a observação (até 300 caracteres).' };
  try {
    if (modoTesteAtivo()) { const { salvarTeste } = await import('./teste'); return salvarTeste(p.data); }
    const c = await contexto();
    if (!c) return { ok: false, mensagem: 'Entre como direção e confirme o segundo fator.' };
    const r = await c.cliente.rpc('ia_reporte_atualizar', { p_id: p.data.id, p_situacao: p.data.situacao, p_observacao: p.data.observacao });
    if (r.error) throw new Error('falha');
    revalidatePath('/gestao/ia-reportes');
    return { ok: true, mensagem: 'Acompanhamento salvo.' };
  } catch { return { ok: false, mensagem: 'Não foi possível salvar. Tente novamente.' }; }
}
