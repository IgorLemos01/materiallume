import { notFound } from 'next/navigation';
import Cenario from './cenario';
export const dynamic = 'force-dynamic';
export default function Page() {
  if (process.env.LUME_E2E !== '1' || process.env.NODE_ENV === 'production') notFound();
  return <Cenario />;
}
