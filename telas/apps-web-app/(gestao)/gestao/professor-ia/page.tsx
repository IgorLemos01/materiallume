import Link from 'next/link';
import { SemPermissao } from '../../../../components/estado';
import { carregar } from './dados';
import { Painel } from './painel';
export const dynamic = 'force-dynamic';
export default async function ProfessorIa() {
  const dados = await carregar();
  return <><Link href="/gestao">← Visão da escola</Link><h1>Professor-IA</h1><p>Libere uma turma quando o professor precisar se ausentar.</p>
    {!dados ? <SemPermissao faltaMfa><h2>Sem permissão</h2><p>Entre como direção e confirme a autenticação em duas etapas.</p></SemPermissao>
      : !dados.escolas.length ? <p>Nenhuma escola vinculada.</p> : <Painel dados={dados} />}</>;
}
