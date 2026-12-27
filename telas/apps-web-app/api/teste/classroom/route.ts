import { NextResponse } from 'next/server';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Reinicia só a memória do Classroom de teste. Fora de LUME_E2E responde 404. */
export async function POST() {
  if (!modoTesteAtivo()) return NextResponse.json({}, { status: 404 });
  const { reiniciarClassroomTeste } = await import('../../../../lib/classroom/teste');
  reiniciarClassroomTeste();
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
