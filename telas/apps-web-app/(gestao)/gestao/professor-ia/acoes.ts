'use server';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { protegerChave } from '../../../../../../packages/server/src/professor-ia';
import { configSupabase } from '../../../../lib/sessao/modo';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { verificarMfa } from '../../../../lib/sessao/mfa';
import { contexto } from './dados';
import { revalidatePath } from 'next/cache';
const Entrada = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('emitir'), escola: z.uuid(), pedido: z.uuid(), codigo: z.string().regex(/^\d{6}$/) }),
  z.object({ acao: z.literal('revogar'), escola: z.uuid(), id: z.uuid(), codigo: z.string().regex(/^\d{6}$/) }),
  z.object({ acao: z.literal('liberar'), turma: z.uuid(), chave: z.string().min(16).max(200), pedido: z.uuid(), ate: z.iso.date() }),
  z.object({ acao: z.literal('encerrar'), turma: z.uuid(), pedido: z.uuid() }),
]);
export type Resultado = { mensagem: string; chave?: string; ok: boolean };
export async function executar(entrada: unknown): Promise<Resultado> {
  const parsed = Entrada.safeParse(entrada);
  if (!parsed.success) return { ok: false, mensagem: 'Confira os campos e tente novamente.' };
  try {
    if (modoTesteAtivo()) { const { executarTeste } = await import('./teste'); return executarTeste(parsed.data); }
    const c = await contexto();
    if (!c) return { ok: false, mensagem: 'Entre como direção e confirme o segundo fator.' };
    const e = parsed.data;
    if (e.acao === 'emitir' || e.acao === 'revogar') {
      const fatores = await c.cliente.auth.mfa.listFactors();
      const fator = fatores.data?.totp.find(f => f.status === 'verified');
      if (fatores.error || !fator) return { ok: false, mensagem: 'Confirme seu autenticador em Conta e segurança antes de continuar.' };
      const verificacao = await verificarMfa(c.cliente, { fatorId: fator.id, codigo: e.codigo });
      if (verificacao.erro) return { ok: false, mensagem: verificacao.erro };
    }
    if (e.acao === 'emitir') {
      const chave = randomBytes(24).toString('base64url');
      const segredo = await protegerChave(chave);
      const r = await c.cliente.rpc('gestao_chave_emitir', { p_escola: e.escola, p_id: e.pedido, p_sal: segredo.sal, p_hash: segredo.hashScrypt });
      if (r.error?.code === '42501') return { ok: false, mensagem: 'Confirme novamente o código do autenticador. A confirmação vale por 5 minutos.' };
      if (r.error || r.data !== true) return { ok: false, mensagem: 'Não foi possível emitir. Verifique se já há uma chave ativa.' };
      revalidatePath('/gestao/professor-ia');
      return { ok: true, chave, mensagem: 'Guarde a chave em local seguro. Ela aparece somente agora.' };
    }
    if (e.acao === 'revogar') {
      const r = await c.cliente.rpc('gestao_chave_revogar', { p_escola: e.escola, p_id: e.id });
      if (r.error) return { ok: false, mensagem: 'Não foi possível revogar. Confirme novamente o código do autenticador e sua escola.' };
      revalidatePath('/gestao/professor-ia');
      return { ok: true, mensagem: 'Chave revogada.' };
    }
    if (e.acao === 'encerrar') {
      const r = await c.cliente.rpc('gestao_professor_ia_encerrar', { p_turma: e.turma, p_pedido: e.pedido });
      if (r.error) return { ok: false, mensagem: 'Encerramento ainda não disponível. Aguarde a atualização do banco.' };
      revalidatePath('/gestao/professor-ia');
      return { ok: true, mensagem: r.data ? 'Professor-IA encerrado para esta turma.' : 'Esta turma já está encerrada.' };
    }
    const painel = await c.cliente.rpc('gestao_professor_ia_painel');
    if (painel.error || painel.data?.prazo !== true) return { ok: false, mensagem: 'Liberação por prazo ainda não disponível. Aguarde a atualização do banco.' };
    const config = configSupabase();
    const servico = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!config || !servico) throw new Error('indisponivel');
    const banco = createClient(config.url, servico, { auth: { persistSession: false, autoRefreshToken: false } });
    // Escopo confirmado pela sessão antes da leitura privilegiada.
    const turma = await c.cliente.from('turmas').select('escola_id').eq('id', e.turma).maybeSingle();
    if (turma.error || !turma.data) throw new Error('turma');
    const r = await banco.from('chaves_mestras').select('id,sal').eq('pessoa_id', c.sessao.usuarioId)
      .eq('escola_id', turma.data.escola_id).is('revogada_em', null).maybeSingle();
    if (r.error) throw new Error('chave');
    const hash = scryptSync(e.chave, Buffer.from(r.data?.sal ?? '00'.repeat(16), 'hex'), 32, { N: 16384, r: 8, p: 1 }).toString('hex');
    const liberacao = await c.cliente.rpc('gestao_professor_ia_liberar', {
      p_turma: e.turma, p_chave: r.data?.id ?? randomUUID(), p_hash: hash, p_pedido: e.pedido, p_ate: e.ate,
    });
    if (liberacao.error?.code === '22023') return { ok: false, mensagem: 'Escolha uma data entre hoje e sete dias à frente, no horário de Brasília.' };
    if (liberacao.error || liberacao.data !== true) return { ok: false, mensagem: 'Professor-IA não liberado. Confira a chave. Após 5 tentativas, aguarde 15 minutos.' };
    revalidatePath('/gestao/professor-ia');
    return { ok: true, mensagem: 'Professor-IA liberado para a turma.' };
  } catch {
    return { ok: false, mensagem: 'Não foi possível concluir. Tente novamente.' };
  }
}
