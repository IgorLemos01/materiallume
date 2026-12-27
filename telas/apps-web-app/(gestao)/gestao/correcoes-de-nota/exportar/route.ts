import { csv } from '../modelo';
import { NextRequest } from 'next/server';
import { Filtro, listar, direcao } from '../dados';
export async function GET(req: NextRequest) {
  try {
    const filtro = Filtro.safeParse(Object.fromEntries(req.nextUrl.searchParams));
    if (!filtro.success) return new Response('Confira o período e os filtros.', { status: 400 });
    return new Response(csv(await listar(filtro.data), (await direcao()).fuso), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="correcoes-de-nota.csv"', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
  } catch { return new Response('Não foi possível exportar. Confirme seu acesso e tente novamente.', { status: 403, headers: { 'Cache-Control': 'no-store' } }); }
}
