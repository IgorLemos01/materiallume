'use client';
export default function Error({ reset }: { reset: () => void }) { return <section role="alert"><h2>Não foi possível concluir a operação</h2><p>Algumas correções podem já ter sido marcadas. Consulte a lista antes de tentar novamente.</p><button onClick={reset}>Consultar novamente</button></section>; }
