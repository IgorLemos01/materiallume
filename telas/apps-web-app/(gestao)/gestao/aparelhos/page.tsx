import Link from 'next/link';
import type { Metadata } from 'next';
import { Erro } from '../../../../components/estado';
import { estadoDoAparelho, mesasDaEscola } from './acoes';
import { Painel } from './painel';
import { ListaDeMesas } from './lista';
import { salasDaEscola } from './acoes-salas';
import { Salas } from './salas';
import { PreCadastro } from './pre-cadastro';
import { Equipamentos } from './equipamentos';
import { equipamentosDaEscola, pedidosDeEntrada } from './acoes-equipamentos';

export const metadata: Metadata = { title: 'Aparelhos · Gestão' };
export const dynamic = 'force-dynamic';

export default async function Page() {
  const e = await estadoDoAparelho();
  const mesas = e.erro ? null : await mesasDaEscola();
  const salas = e.erro ? null : await salasDaEscola();
  const equipamentos = e.erro ? null : await equipamentosDaEscola();
  const pedidos = e.erro ? null : await pedidosDeEntrada();
  return (
    <>
      <Link href="/gestao">← Visão da escola</Link>
      <h1>Aparelhos da sala</h1>
      {e.erro ? <Erro><h2>Indisponível</h2><p>{e.erro}</p></Erro> : <><Painel inicial={e} />{salas ? <><Salas salas={salas} /><PreCadastro salas={salas} />{equipamentos && pedidos ? <Equipamentos equipamentos={equipamentos} pedidos={pedidos} salas={salas} /> : <Erro><h2>Lousas e servidores</h2><p>Não foi possível carregar. Tente de novo em instantes.</p></Erro>}</> : <Erro><h2>Salas</h2><p>Não foi possível carregar as salas. Tente de novo em instantes.</p></Erro>}{mesas ? <ListaDeMesas mesas={mesas} /> : <Erro><h2>Mesas da escola</h2><p>Não foi possível carregar a lista. Tente de novo em instantes.</p></Erro>}</>}
    </>
  );
}
