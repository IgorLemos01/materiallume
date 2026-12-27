import type { Metadata } from 'next';
import { Erro } from '../../../../components/estado';
import { carregarPagina } from './acoes';
import { diaValido, hojeNaEscola } from './dominio';
import { Painel } from './painel';

export const metadata: Metadata = { title: 'Chamada · Professor' };
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ turma?: string | string[]; dia?: string | string[] }> }) {
  const { turma, dia } = await searchParams;
  const turmaId = typeof turma === 'string' ? turma : '';
  const diaEscolhido = typeof dia === 'string' && diaValido(dia) ? dia : hojeNaEscola();
  const { turmas, chamadas, erro } = await carregarPagina(turmaId, diaEscolhido);
  return (
    <>
      <h1>Chamada</h1>
      {erro ? (
        <Erro tentarNovamente={<a href={`/professor/chamada?turma=${encodeURIComponent(turmaId)}&dia=${diaEscolhido}`}>Tentar de novo</a>}>
          <h2>Chamada indisponível</h2>
          <p>{erro}</p>
        </Erro>
      ) : (
        <Painel turmas={turmas} turmaId={turmaId} dia={diaEscolhido} chamadasIniciais={chamadas ?? []} />
      )}
    </>
  );
}
