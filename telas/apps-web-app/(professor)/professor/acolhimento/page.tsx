import { Tela } from '../../../../lib/acolhimento/tela';
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{ cenario?: string }> }) {
  const { cenario } = await searchParams;
  return <Tela perfil="professor" cenario={cenario} />;
}
