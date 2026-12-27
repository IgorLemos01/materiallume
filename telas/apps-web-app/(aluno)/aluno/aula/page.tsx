import type { Metadata } from 'next';
import { Erro } from '../../../../components/estado';
import { lerEstado } from './acoes';
import { Painel } from './painel';

export const metadata: Metadata = { title: 'Aula · Aluno' };
export const dynamic = 'force-dynamic';

export default async function Page() {
  const e = await lerEstado();
  return (
    <>
      <h1>Aula</h1>
      {e.erro && !e.situacao
        ? <Erro tentarNovamente={<a href="/aluno/aula">Tentar de novo</a>}><h2>Aula indisponível</h2><p>{e.erro}</p></Erro>
        : <Painel inicial={e} />}
    </>
  );
}
