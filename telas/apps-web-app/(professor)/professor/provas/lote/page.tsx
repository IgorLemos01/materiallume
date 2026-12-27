import type { Metadata } from 'next';
import { Envio } from './envio';

export const metadata: Metadata = { title: 'Envio em lote · Professor' };
export const dynamic = 'force-dynamic';

export default function Page() {
  return <>
    <h1>Envio em lote de provas</h1>
    <p>Envie o PDF ou as imagens das folhas com QR. O que a leitura não identificar vai para a revisão.</p>
    <Envio />
  </>;
}
