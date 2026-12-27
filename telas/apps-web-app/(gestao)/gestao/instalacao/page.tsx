import Link from 'next/link';
import { carregar } from './dados';
import { Painel } from './painel';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Instalação da escola' };
export default async function Instalacao({ searchParams }: { searchParams: Promise<{ escola?: string }> }) {
  const dados = await carregar((await searchParams).escola);
  return <><Link href="/gestao">← Visão da escola</Link><h1>Instalação da escola</h1><p>Defina as regras da escola, um passo de cada vez.</p>
    {!dados || dados.estado === 'sem-permissao' ? <section role="alert"><h2>Sem permissão</h2><p>Entre como direção, coordenação ou secretaria e confirme o segundo fator.</p></section> : <>
      {dados.escolas.length > 1 && <form><label htmlFor="escola-instalacao">Escola</label><select id="escola-instalacao" name="escola" defaultValue={dados.escolaId} required><option value="" disabled>Selecione a escola</option>{dados.escolas.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}</select><button>Consultar escola</button></form>}
      {!dados.escolas.length ? <p>Nenhuma escola disponível.</p> : dados.escolaId ? <Painel key={dados.escolaId} dados={dados} /> : <p>Selecione uma escola.</p>}
    </>}
  </>;
}
