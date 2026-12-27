"use client";
export default function Error({ reset }: { reset: () => void }) {
  return <main id="conteudo" tabIndex={-1} className="pagina-simples"><h1>Não foi possível abrir o ambiente</h1><p>Tente novamente em alguns instantes.</p><button onClick={reset}>Tentar novamente</button></main>;
}
