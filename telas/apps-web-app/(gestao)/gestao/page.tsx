import { obterSessao } from '../../../lib/sessao/servidor';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { ResumoCorrecoes } from './correcoes-de-nota/resumo';
import { AvisoMedia } from './instalacao/aviso';
import type { Metadata } from 'next';
import { AreaPage } from '../../../components/area-page';
export const metadata: Metadata = { title: 'Gestão' };
export default async function Page() { if ((await obterSessao())?.perfil === "coordenacao") redirect("/gestao/provas"); return <><AreaPage area="gestao" /><Suspense fallback={null}><AvisoMedia /></Suspense><Suspense fallback={<p role="status">Carregando contagem de correções…</p>}><ResumoCorrecoes /></Suspense></>; }
