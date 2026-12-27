import Link from 'next/link';
import { Correcao } from './painel';
import { PedirAnulacao } from './anulacao';
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{ avaliacao?: string; aluno?: string }> }) {
  const p = await searchParams;
  return <><Link href="/professor/provas">Voltar às provas</Link>{p.avaliacao && p.aluno ? <><Correcao key={`${p.avaliacao}-${p.aluno}`} avaliacaoId={p.avaliacao} alunoId={p.aluno} /><PedirAnulacao key={p.avaliacao} avaliacaoId={p.avaliacao} /></> : <p role="alert">Abra uma nota publicada na tela de provas.</p>}</>;
}
