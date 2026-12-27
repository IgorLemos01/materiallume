'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import type { ContagemAnulacoes } from './contagem';
import { textoPendentes } from './contagem';
/** Uma busca por página; o menu aparece duas vezes (celular e computador). */
export function useContagemAnulacoes(ativo: boolean) {
  const caminho = usePathname();
  const [dados, setDados] = useState<ContagemAnulacoes | null>(null);
  useEffect(() => {
    if (!ativo) return;
    const controle = new AbortController();
    const ler = async () => {
      try {
        const r = await fetch('/gestao/anulacoes/contagem-menu', { cache: 'no-store', signal: controle.signal });
        const corpo = await r.json();
        if (!controle.signal.aborted) setDados(r.ok ? corpo : { estado: 'sem-permissao' });
      } catch { if (!controle.signal.aborted) setDados({ estado: 'erro' }); }
    };
    void ler();
    const intervalo = setInterval(() => { if (!document.hidden) void ler(); }, 300000);
    return () => { controle.abort(); clearInterval(intervalo); };
  }, [ativo, caminho]);
  return dados;
}
const ocultoVisualmente = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' } as const;
/** Zero, erro e carregando: sem número. */
export function SeloAnulacoes({ dados }: { dados: ContagemAnulacoes | null }) {
  const total = dados?.estado === 'pronto' ? dados.total : 0;
  if (total <= 0) return null;
  return <><span aria-hidden="true"> · {total}</span><span style={ocultoVisualmente}> ({textoPendentes(total)})</span></>;
}
