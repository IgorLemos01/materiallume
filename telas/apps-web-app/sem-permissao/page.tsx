import Link from "next/link";
export default function SemPermissao() {
  return <main id="conteudo" tabIndex={-1} className="pagina-simples"><h1>Você não tem permissão para esta área</h1><p>Peça à escola para conferir seu vínculo de acesso.</p><Link className="acao" href="/">Voltar à entrada</Link></main>;
}
