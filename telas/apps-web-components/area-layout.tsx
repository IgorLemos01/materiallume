import { AreaMenu } from "./area-menu";
import Link from "next/link";
import { Simbolo } from "./icone";
import { perfis, type Area } from "../lib/perfis";
export function AreaLayout({ area, children, coordenacao = false }: { area: Area; coordenacao?: boolean; children: React.ReactNode }) {
  return <div className="app-shell"><div className="barra"><header className="cabecalho"><Link className="marca" href="/"><Simbolo /><span className="marca-nome">Sala Lume</span></Link><span className="perfil-atual">{coordenacao ? 'Coordenação' : perfis[area].titulo}</span></header>
    <aside className="lateral"><AreaMenu area={area} coordenacao={coordenacao} /></aside></div>
    <main id="conteudo" tabIndex={-1} className="conteudo">{children}</main></div>;
}
