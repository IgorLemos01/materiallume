import { carregarPagina } from '../acoes';
import { linhasDaChamada } from './linhas';
import { gerarCsv } from '../../../../../lib/planilha/csv';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const resultado = await carregarPagina(params.get('turma') ?? '', params.get('dia') ?? '');
    if (resultado.erro) return new Response(resultado.erro, { status: 400, headers });
    const chamadas = resultado.chamadas ?? [];
    if (!chamadas.length) return new Response('Nenhuma aula neste dia.', { status: 404, headers });
    return new Response(gerarCsv([
      ['Data', 'Hora da aula', 'Aluno', 'Situação', 'Mesa'],
      ...linhasDaChamada(chamadas),
    ]), { headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="chamada.csv"' } });
  } catch {
    return new Response('Não foi possível carregar os dados. Tente novamente.', { status: 503, headers });
  }
}
