'use client';
import Link from 'next/link';
import { ContadorMenu, useContagemCorrecoes } from '../app/(gestao)/gestao/correcoes-de-nota/menu';
import { SeloAnulacoes, useContagemAnulacoes } from '../app/(gestao)/gestao/anulacoes/menu';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { atalhos, atalhosCoordenacao, perfis, type Area, type Atalho } from '../lib/perfis';
import { Icone } from './icone';

export function AreaMenu({ area, coordenacao = false }: { area: Area; coordenacao?: boolean }) {
  const caminho = usePathname();
  const perfil = perfis[area];
  const escolheu = useRef(false);
  const irParaConteudo = () => document.getElementById('conteudo')?.focus();
  // A rota nova pode recriar o `main`: foca de novo quando o caminho muda (WCAG 2.4.3).
  useEffect(() => { if (escolheu.current) { escolheu.current = false; irParaConteudo(); } }, [caminho]);
  const itens: Atalho[] = [{ titulo: perfil.secao, href: perfil.href, icone: 'inicio' }, ...(coordenacao ? atalhosCoordenacao : atalhos[area])];
  const grupos = [...new Set(itens.map(i => i.grupo))];
  // Página filha destaca o item mais específico; a raiz da área só vale na própria rota.
  const filho = itens.some(i => i.href === caminho) ? undefined : itens.filter(i => i.href !== perfil.href && caminho?.startsWith(`${i.href}/`)).sort((a, b) => b.href.length - a.href.length)[0];
  const atual = itens.find(i => i.href === caminho) ?? filho ?? itens[0];
  const correcoes = useContagemCorrecoes(area === 'gestao' && !coordenacao);
  const anulacoes = useContagemAnulacoes(area === 'gestao' && !coordenacao);
  const links = <nav aria-label={`Navegação: ${perfil.titulo}`}>
    {grupos.map(grupo => {
      const links = itens.filter(i => i.grupo === grupo).map(item =>
        <Link key={item.href} href={item.href} aria-current={caminho === item.href ? 'page' : item === filho ? 'true' : undefined}><Icone nome={item.icone} />{item.titulo}{item.href === '/gestao/anulacoes' && <SeloAnulacoes dados={anulacoes} />}</Link>);
      return grupo ? <div key={grupo} role="group" aria-label={grupo} className="menu-grupo"><p className="menu-grupo-titulo" aria-hidden="true">{grupo}</p>{links}
        {area === 'gestao' && !coordenacao && grupo === 'Acompanhar' && <ContadorMenu dados={correcoes} />}</div> : links;
    })}
    <div className="menu-sair"><Link href="/"><Icone nome="trocar" />Trocar de área</Link></div>
  </nav>;
  return <>
    <div className="menu-desktop">{links}</div>
    <details key={caminho} className="menu-celular" onToggle={event => event.currentTarget.querySelector('summary')?.setAttribute('aria-expanded', String(event.currentTarget.open))} onKeyDown={event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary')?.focus();
      }
    }}>
      <summary aria-expanded="false" aria-controls={`menu-${area}`}><span>Menu</span><span className="pagina-atual">{atual?.titulo ?? perfil.secao}</span></summary>
      <div id={`menu-${area}`} onClick={event => {
        if ((event.target as HTMLElement).closest('a')) {
          const details = event.currentTarget.closest('details');
          if (details) details.open = false;
          escolheu.current = true;
          irParaConteudo();
        }
      }}>{links}</div>
    </details>
  </>;
}
