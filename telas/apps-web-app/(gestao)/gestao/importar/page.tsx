import Link from 'next/link';
import { SemPermissao } from '../../../../components/estado';
import { acessoClassroom } from '../../../../lib/classroom/acesso';
import { opcoesDeEscopo } from '../../../../lib/importar/opcoes';
import { Painel } from './painel';
export const dynamic = 'force-dynamic';
export default async function Importar() {
  return <><Link href="/gestao">← Visão da escola</Link><h1>Importar CSVs da escola</h1>
    {await acessoClassroom() ? <Painel opcoes={await opcoesDeEscopo()} /> : <SemPermissao faltaMfa><h2>Sem permissão</h2><p>Entre como direção ou secretaria e confirme a autenticação em duas etapas.</p></SemPermissao>}</>;
}
