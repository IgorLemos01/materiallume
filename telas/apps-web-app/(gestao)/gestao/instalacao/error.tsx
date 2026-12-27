'use client';
export default function Erro({ reset }: { reset: () => void }) { return <section role="alert"><h1>Não foi possível carregar a instalação</h1><p>Tente novamente.</p><button onClick={reset}>Tentar novamente</button></section>; }
