import Link from 'next/link';
import { carregar } from './dados';
import { Painel } from './painel';
export const dynamic = 'force-dynamic';
export const metadata = { title:'Convites de acesso', referrer:'no-referrer' as const };
export default async function Convites({ searchParams }: { searchParams: Promise<{ escola?:string }> }) {
  const dados = await carregar((await searchParams).escola);
  return <><Link href="/gestao">← Visão da escola</Link><h1>Convites de acesso</h1><p>Convide pessoas para trabalhar na escola.</p>{!dados ? <section role="alert"><h2>Sem permissão</h2><p>Entre como direção ou secretaria e confirme o segundo fator.</p></section> : <>{!!dados.escolas.length && <form><label htmlFor="escola-convites">Escola</label><select name="escola" id="escola-convites" defaultValue={dados.escolaId}>{dados.escolas.map(e => <option value={e.id} key={e.id}>{e.nome}</option>)}</select><button>Consultar escola</button></form>}{dados.indisponivel ? <p role="status">Convites ainda não disponíveis nesta escola. As outras telas continuam funcionando.</p> : dados.escolaId ? <Painel key={dados.escolaId} dados={dados} /> : <p>Nenhuma escola disponível.</p>}</>}</>;
}
