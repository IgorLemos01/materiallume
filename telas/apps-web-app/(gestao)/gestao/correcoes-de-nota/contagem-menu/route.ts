import { contextoClassroom } from '../../../../../lib/classroom/acesso';
import { lerContagem } from '../contagem';
export const dynamic = 'force-dynamic';
export async function GET() {
  const ctx = await contextoClassroom();
  // 200 sem dado nenhum: falta do segundo fator é situação normal do menu, não erro no console.
  if (!ctx) return Response.json({ estado: 'sem-permissao' }, { headers: { 'Cache-Control': 'private, no-store' } });
  return Response.json(await lerContagem(ctx.cliente, ctx.sessao.perfil, ctx.sessao.escolaId), { headers: { 'Cache-Control': 'private, no-store' } });
}
