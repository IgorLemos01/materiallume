'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Icone } from '../../../../components/icone';
import type { Contagem } from './contagem';
/** Uma busca só por página: o menu aparece duas vezes (celular e computador). */
export function useContagemCorrecoes(ativo: boolean) {
  const caminho = usePathname();
  const [dados, setDados] = useState<Contagem | null>(null);
  useEffect(() => {
    if (!ativo) return;
    const controle = new AbortController();
    const ler = async () => {
      try {
        const r = await fetch('/gestao/correcoes-de-nota/contagem-menu', { cache: 'no-store', signal: controle.signal });
        const corpo = await r.json(); // Lê sempre até o fim: resposta largada segura a conexão aberta.
        if (!controle.signal.aborted) setDados(r.ok ? corpo : { estado: 'sem-permissao' });
      } catch { if (!controle.signal.aborted) setDados({ estado: 'erro' }); }
    };
    void ler();
    const intervalo = setInterval(() => { if (!document.hidden) void ler(); }, 300000);
    return () => { controle.abort(); clearInterval(intervalo); };
  }, [ativo, caminho]);
  return dados;
}
export function ContadorMenu({ dados }: { dados: Contagem | null }) {
  const caminho = usePathname();
  const total = dados?.estado === 'pronto' ? dados.escolas.reduce((s, e) => s + e.total, 0) : null;
  return <Link href="/gestao/correcoes-de-nota" aria-current={caminho === '/gestao/correcoes-de-nota' ? 'page' : undefined}><Icone nome="corrigir" /><span>Correções de nota · {total === null ? (dados ? 'contagem indisponível' : 'carregando contagem') : `${total} ${dados?.estado === 'pronto' && dados.tipo === 'nao-vistas' ? 'não vistas' : 'no total'}`}</span></Link>;
}
