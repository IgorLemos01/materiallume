import type { Metadata } from 'next';
import Link from 'next/link';
import { Painel } from './painel';

export const metadata: Metadata = { title: 'Resultado do ano · Gestão' };
export const dynamic = 'force-dynamic';

export default function Page() {
  return <><Link href="/gestao">← Visão da escola</Link><h1>Resultado do ano</h1><Painel /></>;
}
