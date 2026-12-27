import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { criarClienteServidor } from '../../../../lib/sessao/servidor';
import { recusarPedidoCruzado } from '../../../../lib/sessao/origem';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const recusa = recusarPedidoCruzado(request); // A-34
  if (recusa) return NextResponse.json({ erro: recusa.erro }, { status: recusa.status, headers: { 'Cache-Control': 'no-store' } });
  const cliente = await criarClienteServidor();
  if (cliente) await cliente.auth.signOut();
  const armazem = await cookies();
  armazem.delete('lume-vinculo');
  armazem.delete({ name: 'lume-convite-inicial', path: '/api/convites' });
  return NextResponse.json({}, { headers: { 'Cache-Control': 'no-store' } });
}
