import Link from "next/link";
import { Icone, Simbolo, type NomeIcone } from "../components/icone";
import { perfis, type Area } from "../lib/perfis";
const icones: Record<Area, NomeIcone> = { professor: "quadro", aluno: "livro", gestao: "barras" };
export default function Entrada() {
  return <div className="entrada"><header className="marca"><Simbolo />Sala Lume</header><main id="conteudo" tabIndex={-1}>
<h1>Um espaço para{" "}<br />cada parte da escola.</h1>
    <p className="introducao">Escolha uma área para conhecer o ambiente.</p>
    <aside className="aviso" aria-label="Sobre esta demonstração"><strong>Ambiente de demonstração</strong><p>A entrada é simulada. Nenhum dado escolar está disponível.</p></aside>
    <ul className="perfis">{(Object.keys(perfis) as Area[]).map(id => { const perfil = perfis[id]; return <li key={id}><span className="icone-perfil"><Icone nome={icones[id]} tamanho={24} /></span><h2><Link href={perfil.href} aria-describedby={`resumo-${id}`}>{perfil.titulo}</Link></h2><p id={`resumo-${id}`}>{perfil.resumo}</p><span className="abrir">Conhecer a área <span aria-hidden="true">→</span></span></li>; })}</ul>
  </main><footer>Sala Lume · Aprender, juntos.</footer></div>;
}
