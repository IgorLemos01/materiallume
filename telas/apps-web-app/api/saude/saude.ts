import config from '../../../next.config';
import pacote from '../../../package.json';

type Ambiente = Record<string, string | undefined>;

// Confere a configuração aplicada pelo Next; a prova dos cabeçalhos na resposta é E2E.
export async function verificarSaude(env: Ambiente = process.env) {
  let cabecalhosAtivos = false;
  try {
    const regras = await config.headers!();
    const headers = regras.find((regra) => regra.source === '/:path*')?.headers ?? [];
    const valor = (nome: string) => headers.find((h) => h.key.toLowerCase() === nome)?.value;
    cabecalhosAtivos = Boolean(
      valor('content-security-policy')?.includes("default-src 'self'") &&
      valor('content-security-policy')?.includes("frame-ancestors 'none'") &&
      valor('content-security-policy')?.includes("object-src 'none'") &&
      valor('x-frame-options') === 'DENY' &&
      valor('x-content-type-options') === 'nosniff' &&
      valor('referrer-policy') === 'strict-origin-when-cross-origin' &&
      valor('permissions-policy')?.includes('camera=()'),
    );
  } catch {
    // Nem mensagens de exceção nem valores de configuração saem na resposta pública.
  }
  const verificacoes = {
    NEXT_PUBLIC_SUPABASE_URL: Boolean(env.NEXT_PUBLIC_SUPABASE_URL?.trim()),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: Boolean(env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()),
    modoTesteDesligadoEmProducao: env.NODE_ENV !== 'production' || env.LUME_E2E === undefined,
    cabecalhosDeSeguranca: cabecalhosAtivos,
  };
  return { ok: Object.values(verificacoes).every(Boolean), versao: pacote.version, verificacoes };
}

// Limite global por processo: memória constante, sem guardar IP nem confiar em headers do cliente.
// Cada réplica possui sua janela; proteção distribuída pertence ao proxy da implantação.
export function criarLimite(limite = 60, janelaMs = 60_000) {
  let inicio: number | undefined;
  let usadas = 0;
  return (agora = Date.now()) => {
    if (inicio === undefined || agora - inicio >= janelaMs) {
      inicio = agora;
      usadas = 0;
    }
    if (usadas >= limite) return Math.max(1, Math.ceil((inicio + janelaMs - agora) / 1000));
    usadas++;
    return 0;
  };
}
