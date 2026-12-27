import { lerPeriodo, nomeCsvPeriodo, rotuloPeriodo, AVISO_FUNCAO } from '../periodo';
import { obterSessao } from '../../../../../lib/sessao/servidor';
import { escolherModo } from '../../../../../lib/sessao/modo';
import { TEXTO_POUCOS_ALUNOS, TEXTO_CONTAGEM_OCULTA } from '../adaptador';
import { carregarIndicadores } from '../servidor';
import { gerarCsv } from '../../../../../lib/planilha/csv';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const sessao = await obterSessao();
    const perfil = escolherModo() === 'memoria'
      ? (params.get('perfil') === 'secretaria' ? 'secretaria' : 'direcao')
      : sessao?.perfil;
    if (perfil !== 'direcao' && perfil !== 'secretaria') {
      return new Response('Sem permissão para estes indicadores.', { status: 403, headers });
    }
    let periodo;
    try { periodo = lerPeriodo(params); } catch { return new Response('Confira as datas do período.', { status: 400, headers }); }
    const resultado = await carregarIndicadores(perfil, periodo);
    if (resultado.estado !== 'pronto') {
      return new Response(resultado.estado === 'funcao-ausente' ? AVISO_FUNCAO : resultado.estado === 'erro' ? 'Não foi possível carregar os indicadores. Tente novamente.' : 'Sem permissão para estes indicadores.', {
        status: resultado.estado === 'sem-permissao' ? 403 : 503, headers,
      });
    }
    const habilidade = params.get('habilidade');
    const linhas = resultado.linhas.filter(l => !habilidade || habilidade === 'todas' || l.habilidade === habilidade);
    const presenca = resultado.presenca ?? [];
    if (!linhas.length && !presenca.length) return new Response('Sem provas neste período.', { status: 404, headers });
    const data = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date());
    const csv = gerarCsv([
      [perfil === 'direcao' ? 'Turma' : 'Escola', 'Habilidade', 'Alunos avaliados', 'Acerto (%)', 'Período', 'Data da exportação'],
      ...linhas.map(l => [l.nome, l.habilidade, l.alunos ?? TEXTO_CONTAGEM_OCULTA, l.poucosAlunos ? TEXTO_POUCOS_ALUNOS : l.percentual ?? 'Sem percentual', rotuloPeriodo(periodo), data]),
      ...(presenca.length ? [[], [perfil === 'direcao' ? 'Turma' : 'Escola', 'Presença', 'Alunos', 'Registros de chamada', 'Presença (%)', 'Período', 'Data da exportação'],
        ...presenca.map(l => [l.nome, 'Chamada registrada', l.alunos ?? TEXTO_CONTAGEM_OCULTA, l.registros ?? TEXTO_CONTAGEM_OCULTA, l.poucosAlunos ? TEXTO_POUCOS_ALUNOS : l.percentual ?? 'Sem percentual', rotuloPeriodo(periodo), data])] : []),
    ]);
    return new Response(csv, { headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${nomeCsvPeriodo(periodo)}"` } });
  } catch {
    return new Response('Não foi possível carregar os dados. Tente novamente.', { status: 503, headers });
  }
}
