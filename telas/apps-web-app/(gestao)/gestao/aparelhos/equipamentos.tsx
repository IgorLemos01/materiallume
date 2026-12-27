'use client';
import { useActionState, useState } from 'react';
import { enviarSemLimpar, useFocoErro } from '../../../../components/envio-formulario';
import { aprovarPedido, marcarPerdido, mudarDeSala, recusarPedido, type EstadoEquipamento } from './acoes-equipamentos';
import { dataBr } from './lista';
import type { EquipamentoDaEscola, PedidoDeEntrada } from './pre-cadastro-dados';
import type { Sala } from './salas-dados';

const caixa = { background: 'var(--superficie)', border: '1px solid var(--linha)', borderRadius: 'var(--raio-cartao)', boxShadow: 'var(--sombra-1)', padding: 20, margin: '16px 0', maxWidth: '40rem', overflowX: 'auto' } as const;
const semAjuda = { spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off', autoComplete: 'off' } as const;
const PAPEL = { lousa: 'PC da lousa', servidor: 'Servidor da escola' } as const;
const SITUACAO = { pendente: 'Aguardando entrada', ativo: 'Ativo', revogado: 'Revogado' } as const;

type Acao = (a: EstadoEquipamento, f: FormData) => Promise<EstadoEquipamento>;
const protegida = (acao: Acao): Acao => (a, f) => acao(a, f).catch((): EstadoEquipamento => ({ erro: 'Não foi possível conectar. Tente novamente.' }));

/** Hora curta no fuso da escola, para o prazo do pedido. */
const hora = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

export function Equipamentos({ equipamentos, pedidos, salas }: { equipamentos: EquipamentoDaEscola[]; pedidos: PedidoDeEntrada[]; salas: Sala[] }) {
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [estado, agir, ocupado] = useActionState(async (a: EstadoEquipamento, f: FormData) => {
    const r = await protegida(f.has('aprovar') ? aprovarPedido : f.has('recusar') ? recusarPedido : f.has('perdido') ? marcarPerdido : mudarDeSala)(a, f);
    if (!r.erro) setConfirmando(null);
    return r;
  }, {} as EstadoEquipamento);
  const erroRef = useFocoErro(estado.erro, estado);
  const nomeSala = (id: string) => salas.find((s) => s.id === id)?.nome ?? 'Sala removida';
  const aparelhoPendente = (p: PedidoDeEntrada) => equipamentos.find((e) => e.estado === 'pendente' && e.tipo === p.tipo && e.serie === p.serie) ?? equipamentos.find((e) => e.estado === 'pendente' && e.tipo === p.tipo);
  return (
    <>
      <section style={caixa} aria-labelledby="pedidos">
        <h2 id="pedidos">Pedidos de entrada</h2>
        {pedidos.length === 0 ? <p>Nenhum pedido agora.</p> : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {pedidos.map((p) => {
              const alvo = aparelhoPendente(p);
              const bate = alvo?.serie === p.serie;
              return (
                <li key={p.id} data-testid={`pedido-${p.serie}`} style={{ margin: '12px 0' }}>
                  <strong>{PAPEL[p.tipo]}</strong>, série {p.serie}. Pedido de {dataBr(p.criadoEm)} às {hora(p.criadoEm)}, vale até {hora(p.expiraEm)}.
                  {!alvo ? <p>Sem pré-cadastro para esse papel. Pré-cadastre o aparelho e peça de novo.</p> : (
                    <form action={agir} onSubmit={enviarSemLimpar(agir)}>
                      <input type="hidden" name="pedido" value={p.id} /><input type="hidden" name="aparelho" value={alvo.aparelhoId} />
                      {!bate && <><label htmlFor={`c-${p.id}`}>Código da tela do aparelho</label>{' '}<input id={`c-${p.id}`} name="codigo" required maxLength={9} {...semAjuda} />{' '}</>}
                      <button type="submit" name="aprovar" value="1" disabled={ocupado}>{bate ? 'Aprovar' : 'Aprovar com o código'}</button>{' '}
                      <button type="submit" name="recusar" value="1" formNoValidate disabled={ocupado}>Recusar</button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section style={caixa} aria-labelledby="equip">
        <h2 id="equip">Lousas e servidores</h2>
        {equipamentos.length === 0 ? <p>Nenhum aparelho pré-cadastrado.</p> : (
          <div className="tabela-rolavel"><table>
            <caption className="sr-only" style={{ position: 'absolute', left: -9999 }}>Lousas e servidores, com sala e situação</caption>
            <thead><tr><th scope="col">Série</th><th scope="col">Papel</th><th scope="col">Situação</th><th scope="col">Sala</th><th scope="col">Ação</th></tr></thead>
            <tbody>
              {equipamentos.map((e) => (
                <tr key={e.aparelhoId} data-testid={`aparelho-${e.serie}`}>
                  <th scope="row">{e.serie}</th><td>{PAPEL[e.tipo]}</td><td>{SITUACAO[e.estado]}</td>
                  <td>{e.estado === 'revogado' ? nomeSala(e.salaId) : (
                    <form action={agir} onSubmit={enviarSemLimpar(agir)}>
                      <input type="hidden" name="aparelho" value={e.aparelhoId} />
                      <label htmlFor={`s-${e.aparelhoId}`} className="sr-only" style={{ position: 'absolute', left: -9999 }}>Sala de {e.serie}</label>
                      <select id={`s-${e.aparelhoId}`} name="sala" defaultValue={e.salaId}>
                        {!salas.some((s) => s.id === e.salaId) && <option value={e.salaId}>{nomeSala(e.salaId)}</option>}
                        {salas.filter((s) => s.ativa || s.id === e.salaId).map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
                      </select>{' '}
                      <button type="submit" disabled={ocupado} aria-label={`Mudar ${e.serie} de sala`}>Mudar</button>
                    </form>
                  )}</td>
                  <td>
                    {e.estado === 'revogado' ? '—' : confirmando === e.aparelhoId ? (
                      <form action={agir} onSubmit={enviarSemLimpar(agir)}>
                        <input type="hidden" name="aparelho" value={e.aparelhoId} />
                        <span id={`p-${e.aparelhoId}`}>Marcar {e.serie} como perdido ou roubado? Ele deixa de entrar e não volta sem nova aprovação.</span>{' '}
                        <button type="submit" name="perdido" value="1" aria-describedby={`p-${e.aparelhoId}`} disabled={ocupado}>Sim, perdido ou roubado</button>{' '}
                        <button type="button" disabled={ocupado} onClick={() => setConfirmando(null)}>Cancelar</button>
                      </form>
                    ) : <button type="button" aria-label={`Marcar ${e.serie} como perdido ou roubado`} onClick={() => setConfirmando(e.aparelhoId)}>Perdido ou roubado</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>
      {(estado.erro ?? estado.ok) && <p ref={erroRef} tabIndex={-1} role={estado.erro ? 'alert' : 'status'}>{estado.erro ?? estado.ok}</p>}
    </>
  );
}
