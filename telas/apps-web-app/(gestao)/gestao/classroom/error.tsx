'use client';
export default function Erro({ reset }: { reset: () => void }) { return <section role="alert"><h2>Não foi possível abrir a importação</h2><p>Tente novamente em instantes.</p><button onClick={reset}>Tentar novamente</button></section>; }
