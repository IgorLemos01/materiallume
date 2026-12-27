'use client';
import { Erro } from '../../../../components/estado';

export default function Error({ reset }: { reset: () => void }) { return <Erro><h1>Não foi possível abrir os indicadores</h1><p>Tente novamente em alguns instantes.</p><button onClick={reset}>Tentar novamente</button></Erro>; }
