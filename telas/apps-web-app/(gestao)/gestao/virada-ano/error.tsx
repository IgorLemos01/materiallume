'use client';
export default function Erro({ reset }: { reset: () => void }) { return <section role="alert"><h1>Não foi possível carregar a virada do ano</h1><p>A lista pode estar incompleta. Tente novamente.</p><button onClick={reset}>Tentar novamente</button></section>; }
