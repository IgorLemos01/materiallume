import type { Metadata } from 'next';
import { Formulario } from './formulario';

export const metadata: Metadata = { title: 'Segunda chamada · Professor' };
export const dynamic = 'force-dynamic';

export default async function Page({ searchParams }: { searchParams: Promise<{ origem?: string | string[] }> }) {
  const b = await searchParams;
  const origem = Array.isArray(b.origem) ? b.origem[0] : b.origem;
  return <><h1>Segunda chamada</h1><Formulario origemId={origem ?? ''} /></>;
}
