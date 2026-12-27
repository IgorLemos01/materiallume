'use client';
import { useActionState } from 'react';
import { decidirAnulacao, type Retorno } from './acoes';

export function Decisao({ id }: { id: string }) {
  const [r, acao, pendente] = useActionState<Retorno | null, FormData>(decidirAnulacao, null);
  return <form action={acao} style={{ display: 'grid', gap: '.5rem', maxWidth: '32rem' }}>
    <input type="hidden" name="anulacaoId" value={id} />
    <label>Sua senha (para aprovar)<input type="password" name="senha" autoComplete="current-password" /></label>
    <label>Motivo (para recusar)<textarea name="motivo" maxLength={500} rows={2} /></label>
    <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
      <button name="decisao" value="aprovar" disabled={pendente}>Aprovar anulação</button>
      <button name="decisao" value="recusar" disabled={pendente}>Recusar pedido</button>
    </div>
    {r && <p role={r.ok ? 'status' : 'alert'}>{r.texto}</p>}
  </form>;
}
