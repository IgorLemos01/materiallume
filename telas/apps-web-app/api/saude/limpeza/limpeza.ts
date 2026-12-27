import { timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

// Limite de pedidos: o mesmo de /api/saude (60 por minuto).

export type Situacao = 'em_dia' | 'atrasada' | 'indisponivel';
type Ambiente = Record<string, string | undefined>;
export type ConsultaSaude = () => Promise<unknown>;

// Segredo de 32+ caracteres; comparação em tempo constante (hash do tamanho fixo não vaza o tamanho).
export function segredoConfigurado(env: Ambiente = process.env) {
  const s = env.LUME_SAUDE_SEGREDO;
  return s && s.length >= 32 ? s : undefined;
}

export function autorizado(cabecalho: string | null, segredo: string) {
  const dado = /^Bearer (.+)$/.exec(cabecalho ?? '')?.[1] ?? '';
  const a = Buffer.from(dado), b = Buffer.from(segredo);
  const igual = a.length === b.length && timingSafeEqual(a, b);
  return igual;
}

export function consultaPadrao(env: Ambiente = process.env): ConsultaSaude {
  return async () => {
    const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim(), chave = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !chave) return undefined;
    const { data, error } = await createClient(url, chave, { auth: { persistSession: false } }).rpc('limpeza_saude');
    return error ? undefined : data;
  };
}

// Só o veredito sai; erro, contagem e horários ficam no servidor.
export async function situacaoDaLimpeza(consultar: ConsultaSaude): Promise<Situacao> {
  try {
    const dado = await consultar() as { atrasada?: unknown } | null | undefined;
    if (!dado || typeof dado.atrasada !== 'boolean') return 'indisponivel';
    return dado.atrasada ? 'atrasada' : 'em_dia';
  } catch {
    return 'indisponivel';
  }
}

export async function responder(pedido: Request, consultar: ConsultaSaude, limitar: () => number, env: Record<string, string | undefined> = process.env) {
  const segredo = segredoConfigurado(env);
  if (!segredo) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const headers = { 'Cache-Control': 'no-store' };
  const repetirApos = limitar();
  if (repetirApos) {
    return Response.json({ erro: 'limite_de_taxa' }, { status: 429, headers: { ...headers, 'Retry-After': String(repetirApos) } });
  }
  if (!autorizado(pedido.headers.get('authorization'), segredo)) {
    return Response.json({ erro: 'nao_autorizado' }, { status: 401, headers });
  }
  const situacao = await situacaoDaLimpeza(consultar);
  return Response.json({ situacao }, { status: situacao === 'em_dia' ? 200 : 503, headers });
}
