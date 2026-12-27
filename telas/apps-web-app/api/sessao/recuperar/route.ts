import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { configSupabase } from '../../../../lib/sessao/modo';
import { recusarPedidoCruzado } from '../../../../lib/sessao/origem';
import { chavePedido, configRecuperacao, criarLimitesRecuperacao, mensagemPedido, PedidoSenha } from '../../../../lib/sessao/senha';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limites = criarLimitesRecuperacao();
const pedidos = new Map<string, number>();
const json = (dados: unknown, status = 200) => NextResponse.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: NextRequest) {
  const recusa = recusarPedidoCruzado(request);
  if (recusa) return json({ erro: recusa.erro }, recusa.status);
  const corpo = PedidoSenha.safeParse(await request.json().catch(() => null));
  const chave = z.uuid().safeParse(request.headers.get('idempotency-key'));
  if (!corpo.success || !chave.success) return json({ erro: 'Confira o e-mail e tente novamente.' }, 400);
  const config = configSupabase();
  const recuperacao = configRecuperacao();
  if (!config || !recuperacao) return json({ erro: 'Recuperação de senha ainda não disponível. Peça ajuda à escola.' }, 503);
  const inicio = Date.now();
  // x-real-ip só quando o proxy controlado remove/substitui o header recebido.
  const origem = process.env.LUME_CONFIAR_PROXY_IP === '1' ? request.headers.get('x-real-ip') ?? 'sem-ip' : 'origem-global';
  for (const [id, ate] of pedidos) if (ate <= inicio) pedidos.delete(id);
  const id = chavePedido(corpo.data.email, chave.data);
  const permitido = limites(corpo.data.email, origem);
  if (!pedidos.has(id) && permitido && pedidos.size < 10000) {
    pedidos.set(id, inicio + 15 * 60_000);
    const cliente = createClient(config.url, config.chave, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(6000) }) },
    });
    try { await cliente.auth.resetPasswordForEmail(corpo.data.email, { redirectTo: recuperacao.retorno }); }
    catch { /* Resposta e tempo não revelam conta, limite nem erro do provedor. */ }
  }
  // O timeout do provedor é menor que este piso, inclusive para conta inexistente.
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, 6500 - (Date.now() - inicio))));
  return json({ mensagem: mensagemPedido });
}
