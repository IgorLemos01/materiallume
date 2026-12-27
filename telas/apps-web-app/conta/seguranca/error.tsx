'use client';
export default function Erro({ reset }: { reset: () => void }) {
  return <main id="conteudo" className="pagina-simples"><h1>Segurança da conta</h1><p role="alert">Não foi possível carregar a verificação.</p><button onClick={reset}>Tentar novamente</button><p><a href="/entrar">Voltar para entrar</a></p></main>;
}
