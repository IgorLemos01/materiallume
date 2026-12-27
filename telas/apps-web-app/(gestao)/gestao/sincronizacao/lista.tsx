'use client';
import { useActionState } from 'react';
import { resolver, type Estado } from './acoes';
import { explicacoes, tipos, type Recusa } from './modelo';
import { mostrarData } from '../equipe/modelo';
function Linha({ r, acao, pendente }: { r: Recusa; acao: (form: FormData) => void; pendente: boolean }) {
  const e = explicacoes[r.motivo];
  return <li><article aria-label={`Registro de ${r.tipo ? tipos[r.tipo] : 'tipo desconhecido'}`}>
    <h3>{r.tipo ? tipos[r.tipo] : 'Registro'} · {r.registro_em ? mostrarData(r.registro_em) : 'data desconhecida'}</h3>
    <p>Turma: {r.turma_nome ?? 'não identificada'}</p>
    <p>Aluno: {r.aluno_nome ?? 'não identificado'}</p>
    <p>Motivo: {e.motivo}</p>
    <p>O que fazer: {e.fazer}</p>
    {r.tentativas > 1 && <p>Tentativas de envio: {r.tentativas}.</p>}
    <form action={acao}><input type="hidden" name="id" value={r.id} /><button disabled={pendente}>{pendente ? 'Marcando…' : 'Marcar como resolvido'}</button></form>
  </article></li>;
}
export function Lista({ recusas, total }: { recusas: Recusa[]; total?: number }) {
  // O aviso fica na lista: a linha resolvida some e levaria a confirmação junto.
  const [estado, acao, pendente] = useActionState(resolver, { mensagem: '' } as Estado);
  return <section aria-labelledby="lista-recusas"><h2 id="lista-recusas">Pendentes ({total ?? recusas.length})</h2>
    <p>Mostrando {recusas.length} registros nesta página.</p>
    {estado.mensagem && <p role={estado.sucesso ? 'status' : 'alert'}>{estado.mensagem}</p>}
    {!recusas.length ? <p>Nenhum registro pendente.</p> : <ul>{recusas.map(r => <Linha key={r.id} r={r} acao={acao} pendente={pendente} />)}</ul>}
  </section>;
}
