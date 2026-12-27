import Link from 'next/link';
import { carregar, FalhaDesligamento } from './dados';
import { PainelDesligamento } from './painel';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Desligar pessoa da equipe' };
export default async function Pagina({ searchParams }: { searchParams: Promise<{ vinculo?: string }> }) {
  let dados;
  try { dados = await carregar((await searchParams).vinculo ?? ''); }
  catch (e) { return <><Link href="/gestao/equipe">← Equipe da escola</Link><h1>Conferir desligamento</h1><p role="alert">{e instanceof FalhaDesligamento ? e.message : 'Não foi possível carregar a conferência. Tente novamente.'}</p></>; }
  return <PainelDesligamento {...dados} />;
}
