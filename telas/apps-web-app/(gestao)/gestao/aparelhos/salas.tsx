'use client';
import { useActionState, useState } from 'react';
import { enviarSemLimpar, useFocoErro } from '../../../../components/envio-formulario';
import { dataBr } from './lista';
import { salvarSala, type EstadoSala } from './acoes-salas';
import type { Sala } from './salas-dados';

const caixa = { background: 'var(--superficie)', border: '1px solid var(--linha)', borderRadius: 'var(--raio-cartao)', boxShadow: 'var(--sombra-1)', padding: 20, margin: '16px 0', maxWidth: '40rem', overflowX: 'auto' } as const;
// Nome de sala não é dado de aluno, mas o navegador não deve corrigir nem sugerir.
const semAjuda = { spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off', autoComplete: 'off' } as const;

export function Salas({ salas }: { salas: Sala[] }) {
  const [editando, setEditando] = useState<string | null>(null);
  const [estado, agir, ocupado] = useActionState(async (a: EstadoSala, d: FormData) => {
    const r: EstadoSala = await salvarSala(a, d).catch(() => ({ erro: 'Não foi possível conectar. Tente novamente.' }));
    if (!r.erro) setEditando(null);
    return r;
  }, {} as EstadoSala);
  const erroRef = useFocoErro(estado.erro, estado);
  return (
    <section style={caixa} aria-labelledby="salas">
      <h2 id="salas">Salas</h2>
      {salas.length === 0 ? <p>Nenhuma sala cadastrada.</p> : (
        <div className="tabela-rolavel"><table>
          <caption className="sr-only" style={{ position: 'absolute', left: -9999 }}>Salas da escola</caption>
          <thead><tr><th scope="col">Sala</th><th scope="col">Situação</th><th scope="col">Desde</th><th scope="col">Ação</th></tr></thead>
          <tbody>
            {salas.map((s) => (
              <tr key={s.id} data-testid={`sala-${s.nome}`}>
                {editando === s.id ? (
                  <td colSpan={4}>
                    <form action={agir} onSubmit={enviarSemLimpar(agir)}>
                      <input type="hidden" name="id" value={s.id} /><input type="hidden" name="ativa" value={s.ativa ? '1' : '0'} />
                      <label htmlFor={`n-${s.id}`}>Novo nome de {s.nome}</label>{' '}
                      <input id={`n-${s.id}`} name="nome" defaultValue={s.nome} required maxLength={60} {...semAjuda} />{' '}
                      <button type="submit" disabled={ocupado}>Salvar</button>{' '}
                      <button type="button" disabled={ocupado} onClick={() => setEditando(null)}>Cancelar</button>
                    </form>
                  </td>
                ) : (
                  <>
                    <th scope="row">{s.nome}</th>
                    <td>{s.ativa ? 'Ativa' : 'Desativada'}</td>
                    <td>{dataBr(s.desde)}</td>
                    <td>
                      <button type="button" aria-label={`Renomear ${s.nome}`} onClick={() => setEditando(s.id)}>Renomear</button>{' '}
                      <form action={agir} onSubmit={enviarSemLimpar(agir)} style={{ display: 'inline' }}>
                        <input type="hidden" name="id" value={s.id} /><input type="hidden" name="nome" value={s.nome} />
                        <button type="submit" name="ativa" value={s.ativa ? '0' : '1'} disabled={ocupado} aria-label={`${s.ativa ? 'Desativar' : 'Ativar'} ${s.nome}`}>{s.ativa ? 'Desativar' : 'Ativar'}</button>
                      </form>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
      <form action={agir} onSubmit={enviarSemLimpar(agir)}>
        <label htmlFor="nova-sala">Nome da nova sala</label>{' '}
        <input id="nova-sala" name="nome" required maxLength={60} {...semAjuda} />{' '}
        <button type="submit" disabled={ocupado}>Criar sala</button>
      </form>
      {(estado.erro ?? estado.ok) && <p ref={erroRef} tabIndex={-1} role={estado.erro ? 'alert' : 'status'}>{estado.erro ?? estado.ok}</p>}
    </section>
  );
}
