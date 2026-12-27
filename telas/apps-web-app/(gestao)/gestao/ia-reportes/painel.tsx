'use client';
import { useFocoErro } from '../../../../components/envio-formulario';
import { useState, useTransition } from 'react';
import type { Reporte } from './dados';
import { salvar } from './acoes';
function Item({ r, fuso }: { r: Reporte; fuso: string }) {
  const [situacao, setSituacao] = useState(r.situacao);
  const [observacao, setObservacao] = useState(r.observacao);
  const [resultado, setResultado] = useState<{ ok: boolean; mensagem: string } | null>(null);
  const erroRef = useFocoErro(resultado && !resultado.ok, resultado);
  const [pendente, iniciar] = useTransition();
  return <article aria-labelledby={`titulo-${r.id}`} style={{ borderTop: '1px solid var(--linha)', paddingBlock: 24, overflowWrap: 'anywhere' }}>
    <h2 id={`titulo-${r.id}`}>{r.funcao === 'coach' ? 'Coach' : 'Professor-IA'} · {r.turma}</h2>
    <p><time dateTime={r.criado_em}>{new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, dateStyle: 'short', timeStyle: 'short' }).format(new Date(r.criado_em))}</time></p>
    <h3>Resposta reportada</h3><p style={{ whiteSpace: 'pre-wrap' }}>{r.texto}</p>
    <form method="post" onSubmit={e => { e.preventDefault(); iniciar(async () => { const resultado = await salvar({ id: r.id, situacao, observacao }).catch(() => ({ ok: false, mensagem: 'Não foi possível conectar. Tente novamente.' })); setResultado(resultado); }); }}>
      <p><label htmlFor={`situacao-${r.id}`}>Situação</label><select id={`situacao-${r.id}`} value={situacao} disabled={pendente} onChange={e => setSituacao(e.target.value as Reporte['situacao'])}>
        <option value="novo">Novo</option><option value="visto">Visto</option><option value="resolvido">Resolvido</option>
      </select></p>
      <p><label htmlFor={`obs-${r.id}`}>Observação curta</label><textarea id={`obs-${r.id}`} value={observacao} maxLength={300} rows={3} style={{ width: '100%', maxWidth: 600, boxSizing: 'border-box' }} disabled={pendente} onChange={e => setObservacao(e.target.value)} aria-describedby={`ajuda-${r.id}`} spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off" />
        <small id={`ajuda-${r.id}`} style={{ display: 'block' }}>Até 300 caracteres. Registre a correção da IA, sem dados do aluno.</small></p>
      <button disabled={pendente}>{pendente ? 'Salvando…' : 'Salvar acompanhamento'}</button>
      <p ref={erroRef} tabIndex={-1} role={resultado && !resultado.ok ? "alert" : "status"}>{resultado?.mensagem}{resultado?.ok ? ` Turma: ${r.turma}.` : ""}</p>
    </form>
  </article>;
}
export function Painel({ reportes, fusos }: { reportes: Reporte[]; fusos: Record<string, string> }) {
  if (!reportes.length) return <section><h2>Nenhum reporte</h2><p>Não há respostas reportadas nesta página.</p></section>;
  return <><p>Até 50 reportes por página. Guardados por 90 dias.</p>{reportes.map(r => <Item key={r.id} r={r} fuso={fusos[r.escola_id] ?? 'America/Sao_Paulo'} />)}</>;
}
