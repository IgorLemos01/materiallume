import Link from 'next/link';
import { SemPermissao } from '../../../../components/estado';
import { carregar } from './dados';
import { Painel } from './painel';
import { z } from 'zod';
export const dynamic = 'force-dynamic';
export default async function IaReportes({ searchParams }: { searchParams: Promise<{ pagina?: string }> }) {
  const p = z.coerce.number().int().min(1).max(10000).safeParse((await searchParams).pagina ?? 1);
  const pagina = p.success ? p.data : 1;
  const dados = await carregar(pagina);
  return <><Link href="/gestao">← Visão da escola</Link><h1>Respostas de IA reportadas</h1>
    <p>Acompanhe os avisos para corrigir a IA. A pergunta e a identidade do aluno não aparecem aqui.</p>
    {dados ? <><Painel {...dados} /><nav aria-label="Páginas de reportes"><p>Página {pagina}</p>{pagina > 1 && <p><Link href={`/gestao/ia-reportes?pagina=${pagina - 1}`}>Reportes mais recentes</Link></p>}{dados.temMais && <p><Link href={`/gestao/ia-reportes?pagina=${pagina + 1}`}>Reportes mais antigos</Link></p>}</nav></> : <SemPermissao faltaMfa><h2>Sem permissão</h2><p>Entre como direção e confirme a autenticação em duas etapas.</p></SemPermissao>}</>;
}
