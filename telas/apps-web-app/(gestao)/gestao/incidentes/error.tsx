'use client';
export default function Erro({ reset }: { reset: () => void }) { return <div role="alert"><h1>Não foi possível carregar os responsáveis</h1><button onClick={reset}>Tentar novamente</button></div>; }
