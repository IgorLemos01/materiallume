import Link from 'next/link';
import { Painel } from './painel';
import { escolherModo } from '../../../../lib/sessao/modo';
import { obterSessao } from '../../../../lib/sessao/servidor';
export const dynamic = 'force-dynamic';
export default async function IndicadoresPage() {
  const memoria = escolherModo() === 'memoria';
  const sessao = memoria ? null : await obterSessao();
  return <><Link href="/gestao" style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }}>← Visão da escola</Link><Painel memoria={memoria} perfilInicial={sessao?.perfil === 'secretaria' ? 'secretaria' : 'direcao'} /></>;
}
