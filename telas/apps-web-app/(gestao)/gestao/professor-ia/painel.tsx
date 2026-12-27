'use client';
import { useFocoErro } from '../../../../components/envio-formulario';
import { useState, useTransition } from 'react';
import { executar, type Resultado } from './acoes';
import type { carregar } from './dados';
type Dados = NonNullable<Awaited<ReturnType<typeof carregar>>>;
export function Painel({ dados }: { dados: Dados }) {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const maximo = new Date(`${hoje}T12:00:00Z`); maximo.setUTCDate(maximo.getUTCDate() + 7);
  const [liberar, setLiberar] = useState<{ turma: string; nome: string; chave: string; ate: string } | null>(null);
  const [encerrar, setEncerrar] = useState<{ turma: string; nome: string; ate: string } | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [operacao, setOperacao] = useState<{ acao: 'emitir'; escola: string; pedido: string } | { acao: 'revogar'; escola: string; id: string } | null>(null);
  const [pendente, iniciar] = useTransition();
  const erroRef = useFocoErro<HTMLDivElement>(resultado && !resultado.ok, resultado);
  function enviar(entrada: unknown, turma?: string) {
    setResultado(null);
    iniciar(async () => { const r = await executar(entrada).catch(() => ({ ok: false as const, mensagem: 'Não foi possível conectar. Tente novamente.' })); setResultado(r.ok && turma ? { ...r, mensagem: `Professor-IA liberado para ${turma}.` } : r); if (r.ok) setOperacao(null); });
  }
  return <>
    <div ref={erroRef} tabIndex={-1} role="status" aria-live="polite">{pendente ? 'Processando…' : resultado?.mensagem}</div>
    {resultado?.chave && <section aria-label="Chave emitida"><p>Esta chave será ocultada ao sair ou fazer outra operação.</p><code style={{ overflowWrap: 'anywhere' }}>{resultado.chave}</code><p><button onClick={() => setResultado(null)}>Já guardei. Ocultar chave</button></p></section>}
    <section className="secao"><h2>Chave mestra</h2><p>Cada pessoa da direção pode ter uma chave ativa por escola. Revogar impede novas liberações e encerra também as turmas liberadas por esta chave.</p>
      {dados.escolas.map(escola => {
        const chave = dados.chaves.find(c => c.escola_id === escola.id);
        return <div key={escola.id}><h3>{escola.nome}</h3>{chave
          ? <><p>Chave ativa desde {data(chave.criada_em)}.</p><button className="secundario" disabled={pendente} onClick={() => { setResultado(null); setOperacao({ acao: 'revogar', escola: escola.id, id: chave.id }); }}>Revogar chave · {escola.nome}</button></>
          : <button disabled={pendente} onClick={() => { setResultado(null); setOperacao({ acao: 'emitir', escola: escola.id, pedido: crypto.randomUUID() }); }}>Emitir chave · {escola.nome}</button>}</div>;
      })}
    </section>
    {operacao && <form method="post" aria-label="Confirmar operação da chave" onSubmit={e => {
      e.preventDefault(); const f = e.currentTarget; const codigo = new FormData(f).get('codigo');
      enviar({ ...operacao, codigo }); f.reset();
    }}><h2>Confirme novamente sua identidade</h2><p>Digite um novo código do aplicativo autenticador para {operacao.acao === 'emitir' ? 'emitir' : 'revogar'} a chave. A confirmação vale por 5 minutos. Você não precisa da chave mestra anterior.</p>
      <p><label htmlFor="codigo">Código do autenticador</label><input id="codigo" name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required /></p>
      <button disabled={pendente}>Confirmar {operacao.acao === 'emitir' ? 'emissão' : 'revogação'}</button>{' '}
      <button className="secundario" type="button" disabled={pendente} onClick={() => setOperacao(null)}>Cancelar</button>
    </form>}
    <section className="secao"><h2>Avisos de segurança</h2>{!dados.avisos.length ? <p>Nenhuma alteração de chave registrada.</p> : <ul>{dados.avisos.map(a => <li key={a.alerta_id}>Chave mestra {a.operacao} · {dados.escolas.find(e => e.id === a.escola_id)?.nome} · {data(a.recebido_em)}</li>)}</ul>}</section>
    {liberar && <section aria-label="Confirmar liberação"><h2>Confirmar liberação da turma</h2><p>{liberar.nome} · até o fim do dia {liberar.ate.split('-').reverse().join('/')}, no horário de Brasília.</p><button disabled={pendente} onClick={() => { enviar({ acao: 'liberar', turma: liberar.turma, chave: liberar.chave, ate: liberar.ate, pedido: crypto.randomUUID() }, `${liberar.nome}, até ${liberar.ate.split('-').reverse().join('/')}`); setLiberar(null); }}>Confirmar liberação</button>{' '}<button className="secundario" onClick={() => setLiberar(null)}>Cancelar</button></section>}
    {encerrar && <section aria-label="Confirmar encerramento"><h2>Encerrar para esta turma?</h2><p>{encerrar.nome} · liberação até {data(new Date(Date.parse(encerrar.ate) - 1).toISOString())}, no horário de Brasília.</p><button disabled={pendente} onClick={() => { enviar({ acao: 'encerrar', turma: encerrar.turma, pedido: crypto.randomUUID() }); setEncerrar(null); }}>Confirmar encerramento</button>{' '}<button className="secundario" onClick={() => setEncerrar(null)}>Cancelar</button></section>}
    <section className="secao"><h2>Liberar professor-IA</h2>{!dados.prazo && <p role="status">Liberação por prazo ainda não disponível. Aguarde a atualização do banco.</p>}<p>Após 5 tentativas negadas em 15 minutos, novas tentativas ficam bloqueadas até a janela terminar.</p>
      {!dados.turmas.length ? <p>Nenhuma turma disponível.</p> : <form className="em-linha" method="post" onSubmit={e => {
        e.preventDefault(); const f = e.currentTarget; const campos = new FormData(f);
        setLiberar({ turma: String(campos.get('turma')), chave: String(campos.get('chave')), ate: String(campos.get('ate')), nome: (f.elements.namedItem('turma') as HTMLSelectElement).selectedOptions[0]?.text ?? '' });
        // Só a chave é apagada: limpar a turma fazia a tentativa seguinte liberar outra turma (a primeira da lista).
        (f.elements.namedItem('chave') as HTMLInputElement).value = '';
      }}><p><label htmlFor="turma">Turma</label><select id="turma" name="turma" required defaultValue={dados.turmas.length === 1 ? dados.turmas[0]!.id : ''} style={{ maxWidth: '100%' }}><option value="" disabled>Selecione a turma</option>{dados.turmas.map(t => <option key={t.id} value={t.id}>{dados.escolas.find(e => e.id === t.escola_id)?.nome} · {t.nome} · {t.ano_letivo}</option>)}</select></p>
        <p><label htmlFor="chave">Chave mestra</label><input id="chave" name="chave" type="password" required minLength={16} maxLength={200} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} style={{ maxWidth: '100%' }} /></p><p><label htmlFor="ate">Liberar até</label><input id="ate" name="ate" type="date" required defaultValue={hoje} min={hoje} max={maximo.toISOString().slice(0, 10)} /></p><button disabled={pendente || !dados.prazo}>Liberar turma</button></form>}
    </section>
    <section className="secao"><h2>Liberações recentes</h2>{!dados.historico.length ? <p>Nenhuma liberação registrada.</p> : <ul>{dados.historico.map((h, i) => <li key={i}><strong>{h.turma}</strong><p style={{ overflowWrap: 'anywhere' }}>{data(h.ocorrido_em)} · Responsável: {h.ator_id === dados.eu ? 'você' : `outra pessoa da direção (${h.ator_id})`}</p><p>Até: {h.ate ? data(new Date(Date.parse(h.ate) - 1).toISOString()) : 'sem prazo'} · Situação: {h.ativa === false || !h.ate || h.encerrada_em || Date.parse(h.ate) <= Date.now() ? 'Encerrada' : 'Ativa'}</p>{h.turma_id && h.ate && !h.encerrada_em && h.ativa !== false && Date.parse(h.ate) > Date.now() && <button disabled={pendente} onClick={() => setEncerrar({ turma: h.turma_id!, nome: h.turma, ate: h.ate! })}>Encerrar para esta turma · {h.turma}</button>}</li>)}</ul>}</section>
  </>;
}
function data(valor: string) { return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date(valor)); }
