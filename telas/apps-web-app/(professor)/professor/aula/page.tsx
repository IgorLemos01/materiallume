import type { Metadata } from 'next';
import { Erro } from '../../../../components/estado';
import { turmasEAula } from './acoes';
import { Painel } from './painel';

export const metadata: Metadata = { title: 'Aula · Professor' };
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ turma?: string }> }) {
  const { turma } = await searchParams;
  const { turmas, aula, erro } = await turmasEAula();
  return (
    <>
      <h1>Aula</h1>
      {erro && !turmas.length
        ? <Erro tentarNovamente={<a href="/professor/aula">Tentar de novo</a>}><h2>Aula indisponível</h2><p>{erro}</p></Erro>
        : <Painel turmas={turmas} aulaInicial={aula ?? null} turmaInicial={turmas.some(t => t.id === turma) ? turma : undefined} />}
    </>
  );
}
