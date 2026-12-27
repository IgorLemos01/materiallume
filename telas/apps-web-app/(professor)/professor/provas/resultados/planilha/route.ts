import { z } from 'zod';
import { gerarCsv } from '../../../../../../lib/planilha/csv';
import { alunosDaProva, carregarResultados } from '../dados';
import { linhasDaProva } from '../linhas';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'no-store' };
export async function GET(request: Request) {
  try {
    const id = z.uuid().safeParse(new URL(request.url).searchParams.get('avaliacao'));
    if (!id.success) return new Response('Escolha uma avaliação válida.', { status: 400, headers });
    const resultado = await carregarResultados();
    if (resultado.erro) return new Response(resultado.erro, { status: 503, headers });
    const prova = resultado.dados?.find(p => p.avaliacao.id === id.data);
    if (!prova) return new Response('Sem permissão para esta avaliação.', { status: 403, headers });
    const linhas = linhasDaProva(prova, await alunosDaProva(prova.avaliacao.turmaId));
    if (!linhas.length) return new Response('Nenhuma resposta recebida nesta avaliação.', { status: 404, headers });
    return new Response(gerarCsv([
      ['Avaliação', 'Data', 'Estudante', 'Nota'],
      ...linhas.map(l => [prova.avaliacao.titulo, prova.avaliacao.data.split('-').reverse().join('/'), l.aluno, l.nota]),
    ]), { headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="resultados-prova.csv"' } });
  } catch {
    return new Response('Não foi possível carregar os dados. Tente novamente.', { status: 503, headers });
  }
}
