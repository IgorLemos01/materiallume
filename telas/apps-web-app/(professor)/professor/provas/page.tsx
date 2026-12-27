import Link from 'next/link';
import { escolherModo } from '../../../../lib/sessao/modo';
import Memoria from './memoria';
import Banco from './banco';

// Reavaliar a configuração na requisição, inclusive quando o build foi feito sem env.
export const dynamic = 'force-dynamic';

export default function Page() {
  return <><p><Link className="acao secundario" href="/professor/provas/resultados">Resultados da prova</Link></p>{escolherModo() === 'memoria' ? <Memoria /> : <Banco />}</>;
}
