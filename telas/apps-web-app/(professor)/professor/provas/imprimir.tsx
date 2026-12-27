'use client';
import { useEffect, useState, useTransition } from 'react';
import { imprimirProva } from './nova/acoes';

export function Imprimir({ avaliacaoId }: { avaliacaoId: string }) {
  const [pendente, iniciar] = useTransition();
  const [mensagem, setMensagem] = useState('');
  const [pdf, setPdf] = useState<string | null>(null);
  useEffect(() => () => { if (pdf) URL.revokeObjectURL(pdf); }, [pdf]);
  return <div>
    <button disabled={pendente} onClick={() => iniciar(async () => {
      setMensagem(''); setPdf(null);
      try {
        const r = await imprimirProva(avaliacaoId);
        if (!r.ok) { setMensagem(r.mensagem); return; }
        const bytes = Uint8Array.from(atob(r.pdf), c => c.charCodeAt(0));
        setPdf(URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })));
      } catch { setMensagem('Não foi possível imprimir as folhas.'); }
    })}>{pendente ? 'Gerando PDF…' : 'Imprimir folhas'}</button>
    <p role="status">{mensagem}</p>
    {pdf && <p><a href={pdf} download="folhas-da-turma.pdf">Baixar PDF das folhas</a></p>}
  </div>;
}
