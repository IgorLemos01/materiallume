import { cookies } from 'next/headers';
import { z } from 'zod';
import { criarClienteServidor } from '../../../../lib/sessao/servidor';
import { lerSessao } from '../../../../lib/sessao/ler';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { lerTodas } from '../../../../lib/leitura/paginas';
import { alvoInicial } from '../../../../lib/formularios/alvo';
import { EscolaSchema, MediaSchema, RegistrosSchema, type Dados, type Media } from './modelo';

/** Sessão real: direção e secretaria com segundo fator; coordenação lê pelo vínculo. */
export async function contextoInstalacao() {
  const cliente = await criarClienteServidor();
  if (!cliente) return null;
  const sessao = await lerSessao(cliente, (await cookies()).get('lume-vinculo')?.value);
  if (!sessao || !['secretaria', 'direcao', 'coordenacao'].includes(sessao.perfil)) return null;
  if (sessao.perfil !== 'coordenacao') {
    const nivel = await cliente.auth.mfa.getAuthenticatorAssuranceLevel();
    if (nivel.error || nivel.data.currentLevel !== 'aal2') return null;
  }
  return { cliente, sessao };
}

export const anoAtual = (fuso: string) => Number(new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric' }).format(new Date()));

export async function carregar(escola?: string): Promise<Dados | null> {
  if (modoTesteAtivo()) return (await import('./teste')).carregarTeste(escola);
  const ctx = await contextoInstalacao();
  if (!ctx) return { estado: 'sem-permissao' };
  const { cliente: c, sessao } = ctx;
  const escolas = sessao.escolaId
    ? z.array(EscolaSchema).parse(((await c.from('escolas').select('id,nome').eq('id', sessao.escolaId)).data ?? []))
    : z.array(EscolaSchema).parse(await lerTodas((i, f) => c.rpc('escolas_geridas_lista', {}, { count: 'exact' }).order('id').range(i, f), (e: { id: string }) => e.id));
  const escolaId = sessao.escolaId ?? alvoInicial(escolas, escola);
  if (!escolaId) return { estado: 'ok', escolas, escolaId: '', ano: 0, media: { definida: false, media: null, anoEncerrado: false }, podeDefinir: false, registros: [], temMaisRegistros: false };
  const f = await c.from('escolas').select('fuso').eq('id', escolaId).single();
  if (f.error) throw new Error('Falha ao carregar a escola');
  const ano = anoAtual(z.object({ fuso: z.string() }).parse(f.data).fuso);
  const podeDefinir = sessao.perfil === 'direcao';
  const base = { estado: 'ok' as const, escolas, escolaId, ano, podeDefinir };
  const ler = await c.rpc('media_aprovacao_ler', { p: { escolaId, anoLetivo: ano } });
  if (['PGRST202', '42883'].includes(ler.error?.code ?? '')) return { ...base, media: { definida: false, media: null, anoEncerrado: false }, registros: [], temMaisRegistros: false, indisponivel: true };
  if (ler.error) throw new Error('Falha ao carregar a média');
  const media: Media = MediaSchema.parse(ler.data);
  if (!podeDefinir) return { ...base, media, registros: [], temMaisRegistros: false };
  const reg = await c.rpc('media_aprovacao_registros', { p: { escolaId, limite: 50 } });
  if (reg.error) throw new Error('Falha ao carregar o histórico');
  const r = RegistrosSchema.parse(reg.data);
  return { ...base, media, registros: r.itens, temMaisRegistros: r.temMais };
}

/** Só para o aviso da tela inicial: true quando a média do ano atual falta. Falha de leitura não mostra aviso. */
export async function mediaFaltando(): Promise<boolean> {
  try {
    if (modoTesteAtivo()) return (await import('./teste')).faltandoTeste();
    const ctx = await contextoInstalacao();
    if (!ctx?.sessao.escolaId) return false;
    const f = await ctx.cliente.from('escolas').select('fuso').eq('id', ctx.sessao.escolaId).single();
    if (f.error) return false;
    const ler = await ctx.cliente.rpc('media_aprovacao_ler', { p: { escolaId: ctx.sessao.escolaId, anoLetivo: anoAtual(f.data.fuso) } });
    const m = MediaSchema.safeParse(ler.data);
    return m.success && !m.data.definida && !m.data.anoEncerrado;
  } catch { return false; }
}
