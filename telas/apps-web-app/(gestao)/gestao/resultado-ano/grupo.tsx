import type { ReactNode } from 'react';
import type { PorGrupo } from './dominio';

/** Só os grupos que pedem ação começam abertos. O resumo mantém a contagem visível. */
export function GrupoResultado({ g, children }: { g: Pick<PorGrupo, 'grupo' | 'titulo'> & { quantidade: number }; children: ReactNode }) {
  const titulo = `${g.titulo} (${g.quantidade})`;
  const id = `g-${g.grupo}`;
  return <section aria-labelledby={id}>{['rever', 'proposta', 'recuperacao'].includes(g.grupo)
    ? <><h2 id={id}>{titulo}</h2>{children}</>
    : <details><summary id={id}>{titulo}</summary>{children}</details>}</section>;
}

