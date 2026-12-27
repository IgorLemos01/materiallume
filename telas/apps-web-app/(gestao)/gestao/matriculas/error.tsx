'use client';
export default function Error({ reset }: { reset: () => void }) { return <section role="alert"><h2>Não foi possível carregar as matrículas</h2><p>Confira a conexão e tente novamente.</p><button onClick={reset}>Tentar novamente</button></section>; }
