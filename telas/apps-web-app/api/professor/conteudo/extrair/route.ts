import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { obterSessao } from '../../../../../lib/sessao/servidor';
import { escolherModo } from '../../../../../lib/sessao/modo';
import { cookieSessaoTeste, lerContextoTeste, modoTesteAtivo } from '../../../../../lib/sessao-teste';
import { CorpoGrande, lerCorpoLimitado } from '../../../../../lib/professor/lote/corpo-limitado';
import { mensagemDeEspera, reservarExtracao } from '../../../../../lib/professor/limite-extracao';
import { PROFESSOR_TESTE } from '../../../../../lib/sala/contexto';
import { origemPermitida } from '../../../../../lib/professor/lote/servico';
import { LIMITES_EXTRACAO, configDoAmbiente, extrairTexto, ExtracaoFalhou } from '../../../../../../../packages/server/src/conteudo/extrair-texto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (dados: unknown, status = 200) =>
  NextResponse.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });

/** Só professor da própria sessão. O arquivo não é gravado; a leitura é idempotente. */
async function professorDaSessao(): Promise<string | null> {
  if (escolherModo() === 'memoria' && modoTesteAtivo()) {
    return lerContextoTeste((await cookies()).get(cookieSessaoTeste)?.value)?.perfil === 'professor' ? PROFESSOR_TESTE : null;
  }
  const sessao = await obterSessao();
  return sessao?.perfil === 'professor' ? sessao.usuarioId : null;
}

export async function POST(request: NextRequest) {
  const h = request.headers;
  if (!origemPermitida({ origin: h.get('origin'), host: h.get('host'), forwardedHost: h.get('x-forwarded-host') })) {
    return json({ erro: 'Origem não permitida.' }, 403);
  }
  const professorId = await professorDaSessao();
  if (!professorId) {
    return json({ erro: 'Sem permissão. Entre com seu perfil de professor.' }, 403);
  }

  // Recusa pelo cabeçalho quando possível e, de todo modo, limita a leitura do corpo.
  const tamanho = Number(h.get('content-length') ?? 0);
  if (Number.isFinite(tamanho) && tamanho > LIMITES_EXTRACAO.bytes) {
    return json({ erro: 'O arquivo passa de 10 MB.' }, 413);
  }
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = await lerCorpoLimitado(request.body, LIMITES_EXTRACAO.bytes);
  } catch (erro) {
    if (erro instanceof CorpoGrande) return json({ erro: 'O arquivo passa de 10 MB.' }, 413);
    return json({ erro: 'Envio inválido.' }, 400);
  }

  // Limite por professor, antes de ocupar a leitura (até 25 s por pedido).
  const reserva = await reservarExtracao(professorId);
  if (reserva.ok === 'indisponivel') return json({ erro: 'A leitura está indisponível agora. Tente de novo em instantes.' }, 503);
  if (reserva.ok === false) {
    return NextResponse.json({ erro: mensagemDeEspera(reserva.esperarS), codigo: 'limite_de_envios' }, {
      status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(reserva.esperarS) },
    });
  }

  try {
    const lido = await extrairTexto(bytes, configDoAmbiente());
    return json({ texto: lido.texto, tipo: lido.tipo, ...(lido.paginas === undefined ? {} : { paginas: lido.paginas }) });
  } catch (erro) {
    if (erro instanceof ExtracaoFalhou) return json({ erro: erro.message, codigo: erro.codigo }, erro.status);
    return json({ erro: 'Não foi possível ler o arquivo. Tente novamente.' }, 500);
  }
}
