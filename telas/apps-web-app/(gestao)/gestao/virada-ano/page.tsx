import Link from 'next/link';
import { carregar } from './dados';
import { Painel } from './painel';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Virada do ano' };
export default async function ViradaAno({ searchParams }: { searchParams: Promise<{ escola?: string }> }) {
  const dados = await carregar((await searchParams).escola);
  return <><Link href="/gestao">← Visão da escola</Link><h1>Virada do ano</h1><p>Crie as turmas do ano novo e leve os alunos para elas. Nada do ano anterior se perde.</p>
    {!dados ? <section role="alert"><h2>Sem permissão</h2><p>Entre como direção ou secretaria e confirme o segundo fator.</p></section> : <>
      {!dados.escolas.length ? <p>Nenhuma escola disponível.</p> : <form><label htmlFor="escola-virada">Escola</label><select id="escola-virada" name="escola" defaultValue={dados.escolaId} required><option value="" disabled>Selecione a escola</option>{dados.escolas.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}</select><button>Consultar escola</button></form>}
      {dados.indisponivel ? <p role="status">Virada do ano ainda não disponível neste banco. O resto continua funcionando.</p> : dados.escolaId ? <Painel key={dados.escolaId} dados={dados} /> : !!dados.escolas.length && <p>Selecione uma escola para a virada.</p>}
    </>}
  </>;
}
