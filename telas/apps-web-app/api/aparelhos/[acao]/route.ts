import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  PedidoDesafioSchema, ProvaSchema, aceitarPedido, emitirDesafio, pedirEntrada, provarServidor, recusarPedido,
  type Dependencias, type PortaGestao,
} from '../../../../../../packages/server/src/aparelhos/entrada';
import { listaDeRevogados, manifestoDoAparelho, type PortaNuvem } from '../../../../../../packages/server/src/aparelhos/nuvem';
import { recusarPedidoCruzado } from '../../../../lib/sessao/origem';
import { criarClienteServidor } from '../../../../lib/sessao/servidor';
import { configSupabase } from '../../../../lib/sessao/modo';
import { chaveOpaca, mensagemDeEspera, reservarTentativa } from '../../../../lib/seguranca/limites';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Banco = ReturnType<typeof createClient<any>>;
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const json = (v: unknown, status = 200) => NextResponse.json(v, { status, headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });

// ADR-0008 (SAL-300). Servidor da escola: desafio, prova e pedido-entrada, por Bearer (sem cookie, sem Origin).
// Direção ou Crânios: aceitar e recusar, pela sessão da pessoa (RLS e funções do banco decidem).

function dependenciasComBanco(): { d: Dependencias; banco: Banco } | null {
  const publica = configSupabase();
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const segredo = process.env.LUME_APARELHO_SEGREDO?.trim();
  if (!publica || !chave || !segredo || segredo.length < 32) return null;
  const banco = createClient(publica.url, chave, { auth: { persistSession: false } });
  const d: Dependencias = {
    segredo,
    agora: () => new Date(),
    limite: { reservar: (c, max, janelaS) => reservarTentativa(chaveOpaca('aparelho', c), max, janelaS) },
    aparelhos: {
      async buscarIdentidade(id) {
        const { data, error } = await banco.from('aparelhos')
          .select('id, tipo, chave_publica, escola_id, sala_id, estado, revogado_em, motivo_revogacao').eq('id', id).maybeSingle();
        if (error) throw error;
        if (!data || !data.estado || !data.chave_publica || !data.sala_id) return null;
        return {
          id: data.id, tipo: data.tipo, chavePublica: data.chave_publica, escolaId: data.escola_id, salaId: data.sala_id, estado: data.estado,
          ...(data.revogado_em ? { revogadoEm: new Date(data.revogado_em).toISOString(), motivoRevogacao: data.motivo_revogacao } : {}),
        };
      },
      async pedirEntrada(a) {
        const { data, error } = await banco.rpc('aparelho_pedir_entrada', {
          p_escola: a.escolaId, p_id: a.id, p_tipo: a.tipo, p_numero_serie: a.numeroSerie, p_chave_publica: a.chavePublica, p_codigo_resumo: a.codigoResumo,
        });
        if (error) throw error;
        return data as Record<string, unknown>;
      },
    },
  };
  return { d, banco };
}
const dependencias = () => dependenciasComBanco()?.d ?? null;

function portaNuvem(banco: Banco): PortaNuvem {
  return {
    async revogadosDaEscola(escolaId) {
      const { data, error } = await banco.from('aparelhos').select('id, revogado_em').eq('escola_id', escolaId).eq('estado', 'revogado').order('revogado_em').limit(100000);
      if (error) throw error;
      return (data ?? []).map((r) => ({ id: r.id as string, revogadoEm: r.revogado_em as string }));
    },
    async manifestoMaisRecente(escolaId, salaId) {
      const { data, error } = await banco.from('manifestos').select('carga, chave_id, assinatura')
        .eq('escola_id', escolaId).eq('sala_id', salaId).order('versao', { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return data ? { carga: data.carga as string, chaveId: data.chave_id as string, assinatura: data.assinatura as string } : null;
    },
  };
}

const bearer = (r: NextRequest) => /^Bearer (\S+)$/.exec(r.headers.get('authorization') ?? '')?.[1] ?? null;
const limite = (espera?: number) => json({ erro: mensagemDeEspera(espera ?? 60), esperaSegundos: espera }, 429);

export async function POST(request: NextRequest, { params }: { params: Promise<{ acao: string }> }) {
  const { acao } = await params;
  const corpo: unknown = await request.json().catch(() => null);
  try {
    if (acao === 'aceitar' || acao === 'recusar') {
      const recusa = recusarPedidoCruzado(request);
      if (recusa) return json({ erro: recusa.erro }, recusa.status);
      const usuario = await criarClienteServidor();
      if (!usuario) return json({ erro: 'Aparelhos ainda não disponíveis.' }, 503);
      const gestao: PortaGestao = {
        async aceitar(a) {
          const { data, error } = await usuario.rpc('gestao_pedido_entrada_aceitar', { p_escola: a.escolaId, p_pedido: a.pedidoId, p_aparelho: a.aparelhoId, p_codigo_resumo: a.codigoResumo });
          if (error) throw error;
          return data as Record<string, unknown>;
        },
        async recusar(a) {
          const { data, error } = await usuario.rpc('gestao_pedido_entrada_recusar', { p_escola: a.escolaId, p_pedido: a.pedidoId });
          if (error) throw error;
          return data as Record<string, unknown>;
        },
      };
      const r = await (acao === 'aceitar' ? aceitarPedido : recusarPedido)(gestao, corpo);
      if (r.ok) return json(r.resposta);
      return r.motivo === 'negado' ? json({ erro: 'Sem permissão.' }, 403) : json({ erro: 'Pedido inválido.' }, 400);
    }

    if (!['desafio', 'provar', 'pedir-entrada'].includes(acao)) return json({ erro: 'Não encontrado.' }, 404);
    const d = dependencias();
    if (!d) return json({ erro: 'Aparelhos ainda não disponíveis.' }, 503);

    if (acao === 'desafio') {
      const p = PedidoDesafioSchema.safeParse(corpo);
      if (!p.success) return json({ erro: 'Pedido inválido.' }, 400);
      const r = await emitirDesafio(d, p.data.aparelhoId);
      return r.ok ? json({ desafio: r.desafio, expiraEm: r.expiraEm, selo: r.selo }) : limite(r.esperaSegundos);
    }
    if (acao === 'provar') {
      const p = ProvaSchema.safeParse(corpo);
      if (!p.success) return json({ erro: 'Pedido inválido.' }, 400);
      const r = await provarServidor(d, p.data);
      if (r.ok) return json({ sessao: r.sessao, expiraEm: r.expiraEm });
      return r.motivo === 'limite' ? limite(r.esperaSegundos) : json({ erro: 'Não autorizado.' }, 401);
    }
    const r = await pedirEntrada(d, bearer(request), corpo);
    if (r.ok) return json(r.resposta);
    if (r.motivo === 'nao_autenticado') return json({ erro: 'Não autorizado.' }, 401);
    if (r.motivo === 'limite') return limite(r.esperaSegundos);
    return r.motivo === 'negado' ? json({ erro: 'Pedido recusado.' }, 403) : json({ erro: 'Pedido inválido.' }, 400);
  } catch {
    return json({ erro: 'Aparelhos indisponíveis agora. Tente de novo.' }, 500);
  }
}

// Leituras do servidor da escola, por Bearer: GET /api/aparelhos/revogados e /api/aparelhos/manifesto?aparelhoId=...
export async function GET(request: NextRequest, { params }: { params: Promise<{ acao: string }> }) {
  const { acao } = await params;
  if (acao !== 'revogados' && acao !== 'manifesto') return json({ erro: 'Não encontrado.' }, 404);
  const c = dependenciasComBanco();
  if (!c) return json({ erro: 'Aparelhos ainda não disponíveis.' }, 503);
  const nuvem = portaNuvem(c.banco);
  try {
    if (acao === 'revogados') {
      const r = await listaDeRevogados(c.d, nuvem, bearer(request));
      return r.ok ? json(r.resposta) : json({ erro: 'Não autorizado.' }, 401);
    }
    const consulta = Object.fromEntries(request.nextUrl.searchParams);
    const r = await manifestoDoAparelho(c.d, nuvem, bearer(request), consulta);
    if (r.ok) return json(r.resposta);
    if (r.motivo === 'nao_autenticado') return json({ erro: 'Não autorizado.' }, 401);
    if (r.motivo === 'invalido') return json({ erro: 'Pedido inválido.' }, 400);
    return r.motivo === 'negado' ? json({ erro: 'Pedido recusado.' }, 403) : json({ erro: 'Manifesto ainda não publicado.' }, 404);
  } catch {
    return json({ erro: 'Aparelhos indisponíveis agora. Tente de novo.' }, 500);
  }
}
