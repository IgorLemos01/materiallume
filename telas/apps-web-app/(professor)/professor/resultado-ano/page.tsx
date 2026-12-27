import type { Metadata } from 'next';
import { Resultado } from './resultado';

export const metadata: Metadata = { title: 'Resultado do ano · Professor' };
export const dynamic = 'force-dynamic';

export default function Page() {
  return <><h1>Resultado do ano</h1><Resultado /></>;
}
