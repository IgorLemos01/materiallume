'use client';
export default function Erro({ reset }: { reset: () => void }) { return <section role="alert"><h1>Não foi possível carregar o desligamento</h1><button onClick={reset}>Tentar novamente</button></section>; }
