'use client';
export default function Erro({ reset }: {reset:()=>void}) { return <section role="alert"><h2>Não foi possível carregar os convites</h2><p>Tente novamente em alguns instantes.</p><button onClick={reset}>Tentar novamente</button></section>; }
