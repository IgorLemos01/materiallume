import Link from 'next/link';
import { mediaFaltando } from './dados';
/** Aviso na tela inicial da gestão enquanto a média de aprovação do ano falta. */
export async function AvisoMedia() {
  if (!await mediaFaltando()) return null;
  return <section role="status" aria-labelledby="aviso-media"><h2 id="aviso-media">Média de aprovação não definida</h2><p>A direção precisa definir a média da escola.</p><Link href="/gestao/instalacao">Ir para a instalação da escola</Link></section>;
}
