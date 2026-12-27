'use client';
import { Erro } from '../../../../components/estado';
export default function Error({ reset }: { reset: () => void }) { return <Erro tentarNovamente={<button onClick={reset}>Tentar novamente</button>}><h2>Não foi possível abrir a importação</h2><p>Tente novamente em instantes.</p></Erro>; }
