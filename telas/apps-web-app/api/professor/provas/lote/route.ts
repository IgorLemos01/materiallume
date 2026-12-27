import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { obterSessao } from '../../../../../lib/sessao/servidor';
import { escolherModo } from '../../../../../lib/sessao/modo';
import { cookieSessaoTeste, lerContextoTeste, modoTesteAtivo } from '../../../../../lib/sessao-teste';
import { CorpoGrande, lerCorpoLimitado } from '../../../../../lib/professor/lote/corpo-limitado';
import { chaveOpaca, pegarVaga, reservarTentativa } from '../../../../../lib/seguranca/limites';
import { LIMITES } from '../../../../../lib/professor/lote/validar';
import { obterServicoLeitura, processarEnvio, repositorioProducao, repositorioTeste, USUARIO_TESTE, origemPermitida } from '../../../../../lib/professor/lote/servico';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// A-33. Folga para a escola corrigir várias turmas no mesmo dia: 30 envios por hora (um professor com 8 turmas,
// 2 lotes cada, usa 16) e 3 trabalhos ao mesmo tempo (dois lotes seguidos mais um reenvio). O freio é contra
// enfileirar sem fim no OCR e na IA de manuscrito, não contra uso normal.
const LIMITE_LOTE = { porHora: 30, simultaneos: 3, janelaS: 3600, ttlVagaS: 900 } as const;
const json = (dados: unknown, status = 200) => NextResponse.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: NextRequest) {
  const h = request.headers;
  if (!origemPermitida({ origin: h.get('origin'), host: h.get('host'), forwardedHost: h.get('x-forwarded-host') })) return json({ erro: 'Origem não permitida.' }, 403);
  let usuarioId: string | null = null;
  if (escolherModo() === 'memoria' && modoTesteAtivo()) {
    const t = lerContextoTeste((await cookies()).get(cookieSessaoTeste)?.value);
    if (t?.perfil === 'professor') usuarioId = USUARIO_TESTE;
  } else {
    const s = await obterSessao();
    if (s?.perfil === 'professor') usuarioId = s.usuarioId;
  }
  if (!usuarioId) return json({ erro: 'Sem permissão. Entre com seu perfil de professor.' }, 403);
  const espera = await reservarTentativa(chaveOpaca('lote', usuarioId), LIMITE_LOTE.porHora, LIMITE_LOTE.janelaS);
  if (espera > 0) return NextResponse.json({ erro: `Muitos envios seguidos. Espere ${Math.ceil(espera / 60)} minuto(s) e envie de novo.` }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(espera) } });
  const vaga = await pegarVaga(chaveOpaca('lote-vaga', usuarioId), LIMITE_LOTE.simultaneos, LIMITE_LOTE.ttlVagaS);
  if (!vaga) return NextResponse.json({ erro: 'Você já tem 3 lotes em leitura. Espere um terminar e envie de novo.' }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' } });
  try {
  const tamanho = Number(request.headers.get('content-length') ?? 0);
  if (!Number.isFinite(tamanho) || tamanho < 0 || tamanho > LIMITES.bytesTotal + 1024 * 1024) return json({ erro: 'O envio passa de 60 MB. Divida em lotes menores.' }, 413);
  let form: FormData;
  try {
    const corpo = await lerCorpoLimitado(request.body, LIMITES.bytesTotal + 1024 * 1024);
    form = await new Response(corpo, { headers: { 'Content-Type': h.get('content-type') ?? '' } }).formData();
  } catch (erro) {
    if (erro instanceof CorpoGrande) return json({ erro: 'O envio passa de 60 MB. Divida em lotes menores.' }, 413);
    return json({ erro: 'Envio inválido.' }, 400);
  }
  if (!form) return json({ erro: 'Envio inválido.' }, 400);
  const origem = form.get('origem') === 'foto' ? 'foto' : 'scanner';
  const itens = form.getAll('arquivos').filter((v): v is File => typeof v !== 'string');
  const arquivos = await Promise.all(itens.map(async f => ({ nome: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })));
  const emMemoria = escolherModo() === 'memoria';
  const repo = emMemoria ? repositorioTeste() : repositorioProducao(usuarioId);
  try {
    if (!repo) return json(await processarEnvio({ arquivos, origem, usuarioId }, null, repositorioTeste()));
    return json(await processarEnvio({ arquivos, origem, usuarioId }, obterServicoLeitura(), repo));
  } catch {
    return json({ erro: 'Não foi possível processar o lote. Tente novamente.' }, 500);
  }
  } finally { await vaga.soltar(); }
}
