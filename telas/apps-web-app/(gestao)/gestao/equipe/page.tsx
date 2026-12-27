import Link from 'next/link';
import { carregar } from './dados';
import { Painel } from './painel';
import { ListaDesligamento } from './desligar/lista';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Equipe da escola' };
export default async function Equipe({ searchParams }: { searchParams: Promise<{ escola?: string }> }) {
  const dados = await carregar((await searchParams).escola);
  return <><Link href="/gestao">← Visão da escola</Link><h1>Equipe da escola</h1><p>Organize as turmas dos professores que já têm vínculo com a escola.</p>
    {!dados ? <section role="alert"><h2>Sem permissão</h2><p>Entre como direção ou secretaria e confirme o segundo fator.</p></section> : <>
      {!dados.escolas.length ? <p>Nenhuma escola disponível.</p> : <form><label htmlFor="escola-equipe">Escola</label><select id="escola-equipe" name="escola" defaultValue={dados.escolaId} required><option value="" disabled>Selecione a escola</option>{dados.escolas.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}</select><button>Consultar escola</button></form>}
      {dados.indisponivel ? <p role="status">Equipe ainda não disponível nesta escola. As outras telas continuam funcionando.</p> : dados.escolaId ? <Painel key={dados.escolaId} dados={dados} /> : !!dados.escolas.length && <p>Selecione uma escola para consultar a equipe.</p>}
      {!!dados.escolaId && <ListaDesligamento escola={dados.escolaId} />}
    </>}
  </>;
}
