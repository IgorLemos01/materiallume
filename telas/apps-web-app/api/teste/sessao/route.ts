import { entradaTesteSchema, prepararTeste } from '../../../../lib/acolhimento/estado-teste';
import { NextRequest, NextResponse } from 'next/server';
import { cookieSessaoTeste, criarSessaoTeste, duracaoSessaoTeste, lerSessaoTeste, modoTesteAtivo } from '../../../../lib/sessao-teste';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function resposta(dados: unknown, status = 200) {
  return NextResponse.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  if (!modoTesteAtivo()) return resposta({}, 404);
  let corpo: unknown;
  try { corpo = await request.json(); } catch { return resposta({ erro: 'Perfil inválido.' }, 400); }
  const entrada = entradaTesteSchema.safeParse(corpo);
  if (!entrada.success || (entrada.data.mensagem && (entrada.data.perfil !== 'aluno' || entrada.data.escopo !== 'turma-principal'))) return resposta({ erro: 'Cenário inválido.' }, 400);
  const { perfil, cenario, escopo } = entrada.data;
  prepararTeste(entrada.data);
  const resultado = resposta({ perfil });
  resultado.cookies.set(cookieSessaoTeste, criarSessaoTeste(perfil, { cenario, escopo }), {
    httpOnly: true, sameSite: 'strict', path: '/', maxAge: duracaoSessaoTeste,
    secure: request.nextUrl.protocol === 'https:',
  });
  return resultado;
}

export async function GET(request: NextRequest) {
  if (!modoTesteAtivo()) return resposta({}, 404);
  const perfil = lerSessaoTeste(request.cookies.get(cookieSessaoTeste)?.value);
  return perfil ? resposta({ perfil }) : resposta({}, 401);
}
