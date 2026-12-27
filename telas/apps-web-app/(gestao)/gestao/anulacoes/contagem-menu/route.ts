import { contextoClassroom } from '../../../../../lib/classroom/acesso';
import { criarServicoAnulacao } from '../../../../../../../packages/server/src/anulacao/servico';
import { contarPendentes, type ContagemAnulacoes } from '../contagem';
export const dynamic = 'force-dynamic';
const cabecalhos = { 'Cache-Control': 'private, no-store' };
export async function GET() {
  const ctx = await contextoClassroom();
  if (!ctx || ctx.sessao.perfil !== 'direcao' || !ctx.sessao.escolaId) return Response.json({ estado: 'sem-permissao' } satisfies ContagemAnulacoes, { headers: cabecalhos });
  try {
    const itens = await criarServicoAnulacao(ctx.cliente).listaDirecao(ctx.sessao.escolaId);
    return Response.json({ estado: 'pronto', total: contarPendentes(itens) } satisfies ContagemAnulacoes, { headers: cabecalhos });
  } catch { return Response.json({ estado: 'erro' } satisfies ContagemAnulacoes, { headers: cabecalhos }); }
}
