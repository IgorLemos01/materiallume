'use client';
export default function Error({ reset }: { reset: () => void }) { return <section role="alert"><h1>Não foi possível carregar os reportes</h1><p>Tente novamente em alguns instantes.</p><button onClick={reset}>Tentar novamente</button></section>; }
