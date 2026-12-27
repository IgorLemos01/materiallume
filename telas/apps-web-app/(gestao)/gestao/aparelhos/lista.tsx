'use client';
import { useFocoErro } from '../../../../components/envio-formulario';
import { useState, useTransition } from 'react';
import type { MesaDaEscola } from '../../../../lib/sala/aparelhos';
import { revogarMesa } from './acoes';

const caixa = { background: 'var(--superficie)', border: '1px solid var(--linha)', borderRadius: 'var(--raio-cartao)', boxShadow: 'var(--sombra-1)', padding: 20, margin: '16px 0', maxWidth: '40rem', overflowX: 'auto' } as const;

/** DD/MM/AAAA no fuso da escola. */
export function dataBr(iso?: string): string {
  if (!iso) return 'não informado';
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));
}

export function ListaDeMesas({ mesas }: { mesas: MesaDaEscola[] }) {
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ erro?: string; ok?: string }>({});
  const [ocupado, iniciar] = useTransition();
  const erroRef = useFocoErro(msg.erro, msg);
  const revogar = (id: string) => iniciar(async () => {
    const r = await revogarMesa(id).catch(() => ({ erro: 'Não foi possível revogar. Tente novamente.' }));
    setMsg(r.erro ? { erro: r.erro } : { ok: `Mesa ${mesas.find(m => m.id === id)?.numero} revogada. O número está livre.` });
    if (!r.erro) setConfirmando(null);
  });
  return (
    <section style={caixa} aria-labelledby="mesas">
      <h2 id="mesas">Mesas da escola</h2>
      {mesas.length === 0 ? <p>Nenhuma mesa cadastrada.</p> : (
        <div className="tabela-rolavel"><table>
          <caption className="sr-only" style={{ position: 'absolute', left: -9999 }}>Mesas da escola e situação de cada uma</caption>
          <thead><tr><th scope="col">Mesa</th><th scope="col">Situação</th><th scope="col">Desde</th><th scope="col">Ação</th></tr></thead>
          <tbody>
            {mesas.map((m) => (
              <tr key={m.id} data-testid={`mesa-${m.numero}-${m.ativo ? 'ativa' : 'revogada'}`}>
                <th scope="row">{m.numero}</th>
                <td>{m.ativo ? 'Ativa' : 'Revogada'}</td>
                <td>{dataBr(m.desde)}</td>
                <td>
                  {!m.ativo ? '—' : confirmando === m.id ? (
                    <>
                      <span id={`c-${m.id}`}>Revogar a mesa {m.numero}?</span>{' '}
                      <button type="button" aria-describedby={`c-${m.id}`} disabled={ocupado} onClick={() => revogar(m.id)}>Sim, revogar</button>{' '}
                      <button type="button" disabled={ocupado} onClick={() => setConfirmando(null)}>Cancelar</button>
                    </>
                  ) : <button type="button" aria-label={`Revogar a mesa ${m.numero}`} onClick={() => { setMsg({}); setConfirmando(m.id); }}>Revogar</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      {(msg.erro ?? msg.ok) && <p ref={erroRef} tabIndex={-1} role={msg.erro ? 'alert' : 'status'}>{msg.erro ?? msg.ok}</p>}
    </section>
  );
}
