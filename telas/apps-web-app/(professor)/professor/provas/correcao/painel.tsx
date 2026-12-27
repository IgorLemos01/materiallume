'use client';
import { useEffect, useRef, useState } from 'react';
import type { ProvaDoBanco } from '../../../../../lib/professor/provas';
import type { PedidoCorrecao } from '../../../../../lib/correcao/correcao';
import type { Cursor, ItemCorrecaoLida } from '../../../../../lib/correcao/leitura';
import { carregarCorrecao, corrigirPublicada, historicoCorrecao } from './acoes';
import { HabilidadeBncc } from '../../../../../components/habilidade-bncc';
import { preparar, type Edicao } from './calculo';
import styles from './painel.module.css';
const numero = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const data = (d: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(d));
export type Porta = { carregar: typeof carregarCorrecao; corrigir: typeof corrigirPublicada; historico: typeof historicoCorrecao };
const portaReal: Porta = { carregar: carregarCorrecao, corrigir: corrigirPublicada, historico: historicoCorrecao };
export function Correcao({ avaliacaoId, alunoId, porta = portaReal }: { avaliacaoId: string; alunoId: string; porta?: Porta }) {
  const [prova, setProva] = useState<ProvaDoBanco>();
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [edicoes, setEdicoes] = useState<Record<string, Edicao>>({});
  const [justificativa, setJustificativa] = useState('');
  const [conferindo, setConferindo] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [reenvio, setReenvio] = useState(false);
  const [mudou, setMudou] = useState(false);
  const [historico, setHistorico] = useState<ItemCorrecaoLida[]>([]);
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [erroHistorico, setErroHistorico] = useState('');
  const [lendo, setLendo] = useState(false);
  const pedido = useRef<PedidoCorrecao | null>(null);
  const trava = useRef(false);
  const aviso = useRef<HTMLDivElement>(null);
  useEffect(() => { if (erro || mensagem || mudou) aviso.current?.focus(); }, [erro, mensagem, mudou]);
  async function lerHistorico(p: ProvaDoBanco, mais?: Cursor) {
    setLendo(true); setErroHistorico('');
    try {
      const r = await porta.historico(avaliacaoId, alunoId, p.avaliacao.turmaId, mais);
      if ('erro' in r) { setErroHistorico(r.erro ?? 'Histórico indisponível.'); return; }
      setHistorico(h => mais ? [...h, ...r.itens.filter(i => !h.some(a => a.id === i.id))] : r.itens);
      setCursor(r.proximo);
    } catch { setErroHistorico('Não foi possível carregar o histórico.'); }
    finally { setLendo(false); }
  }
  async function carregar() {
    setCarregando(true); setProva(undefined); setErro('');
    try {
      const r = await porta.carregar(avaliacaoId, alunoId);
      if (!r.prova) { setErro(r.erro ?? 'Nota indisponível.'); return; }
      setProva(r.prova);
      setEdicoes(Object.fromEntries(r.prova.questoes.map(q => [q.id, { ativa: false, lida: r.prova.respostas.find(a => a.questaoId === q.id && a.alunoId === alunoId)?.lida ?? '', pontos: '', antes: '', pontuar: false }])));
      void lerHistorico(r.prova);
    } catch { setErro('Não foi possível carregar a nota.'); }
    finally { setCarregando(false); }
  }
  useEffect(() => { void carregar(); }, [avaliacaoId, alunoId]);
  let previa: ReturnType<typeof preparar> | undefined;
  let erroPrevia = '';
  if (prova) { try { previa = preparar(prova, alunoId, edicoes); } catch (e) { erroPrevia = (e as Error).message; } }
  const editar = (id: string, valor: Partial<Edicao>) => { setEdicoes(e => ({ ...e, [id]: { ...e[id]!, ...valor } })); setConferindo(false); };
  async function enviar() {
    if (trava.current || !previa) return;
    trava.current = true; setOcupado(true); setErro(''); setMensagem('');
    if (!pedido.current) pedido.current = { avaliacaoId, alunoId, ...previa, pedido: crypto.randomUUID(), justificativa: justificativa.trim() };
    try {
      const r = await porta.corrigir(pedido.current);
      if (r.ok) {
        setMensagem(r.texto + (r.valor === undefined ? '' : ` Total: ${numero(r.valor)} pontos.`));
        pedido.current = null; setReenvio(false); setConferindo(false); setJustificativa('');
        await carregar();
      } else if (r.resultado === 'nota_alterada') {
        pedido.current = null; setReenvio(false); setConferindo(false); setMudou(true); await carregar();
      } else {
        setErro(r.texto);
        // Resultado desconhecido: preserve exatamente o pedido para uma repetição segura.
        if (r.resultado === 'erro') setReenvio(true); else { pedido.current = null; setReenvio(false); setConferindo(false); }
      }
    } catch { setErro('A resposta não chegou. Repita o mesmo pedido para conferir o resultado.'); setReenvio(true); }
    finally { trava.current = false; setOcupado(false); }
  }
  const nota = prova?.notas.find(n => n.alunoId === alunoId);
  const ausente = prova?.ausentes.includes(alunoId);
  return <section className={styles.painel} aria-labelledby="titulo-correcao">
    <h1 id="titulo-correcao">Corrigir nota</h1>
    <div ref={aviso} tabIndex={-1} role={erro ? 'alert' : 'status'}>
      {erro && <p>{erro}</p>}{mensagem && <p>{mensagem}</p>}
      {mudou && prova && !carregando && <p>A nota mudou enquanto esta tela estava aberta. Novo valor: {nota ? numero(nota.valor) : 'Ausente'}. Confira novamente as questões antes de confirmar.</p>}
    </div>
    {carregando ? <p role="status">Carregando nota…</p> : !prova ? <button onClick={() => void carregar()}>Tentar novamente</button> : <>
      <h2>{prova.avaliacao.titulo || 'Prova sem título'}</h2>
      <p>{prova.alunos.find(a => a.id === alunoId)?.nome || 'Estudante'} · {ausente ? 'Ausente' : `Nota publicada: ${numero(nota?.valor ?? 0)} pontos`}</p>
      <p>A direção será avisada e a troca fica registrada</p>
      <form method="post" onSubmit={e => { e.preventDefault(); if (!previa) { setErro(erroPrevia); return; } setMudou(false); setConferindo(true); }}>
        <fieldset disabled={ocupado || reenvio || !prova.questoes.length}><legend>Questões para corrigir</legend>
          {!prova.questoes.length && <p>Nenhuma questão disponível para corrigir nesta prova.</p>}
          {ausente && <p>Estava ausente por engano? Confira todas as questões para publicar a nota.</p>}
          {prova.questoes.map(q => { const e = edicoes[q.id]; if (!e) return null; const prefixo = `q-${q.id}`; return <div className={styles.questao} key={q.id}>
            <h3>Questão {q.numero} · {numero(q.peso)} {q.peso === 1 ? 'ponto' : 'pontos'}</h3>
            {q.habilidade && <p><HabilidadeBncc codigo={q.habilidade} /></p>}
            {!ausente && <label><input type="checkbox" checked={e.ativa} onChange={v => editar(q.id, { ativa: v.target.checked })} /> Corrigir questão {q.numero}</label>}
            {(e.ativa || ausente) && <>
              <label htmlFor={`${prefixo}-resposta`}>Resposta da questão {q.numero}{q.tipo === 'objetiva' ? ' (A a E ou em branco)' : ''}</label>
              <input id={`${prefixo}-resposta`} value={e.lida} maxLength={q.tipo === 'objetiva' ? 1 : 2000} pattern={q.tipo === 'objetiva' ? '[A-Ea-e]?' : undefined} spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off" onChange={v => editar(q.id, { lida: q.tipo === 'objetiva' ? v.target.value.toUpperCase() : v.target.value })} />
              {q.tipo === 'escrita' && <>
                {!ausente && <label><input type="checkbox" checked={e.pontuar} onChange={v => editar(q.id, { pontuar: v.target.checked })} /> Alterar pontos da questão {q.numero}</label>}
                {(e.pontuar || ausente) && <>
                  {!ausente && <><p>O banco não guarda os pontos por questão escrita; informe quantos pontos valia antes para conferir a troca.</p>
                    <label htmlFor={`${prefixo}-antes`}>Quantos pontos valia antes · questão {q.numero}</label>
                    <input id={`${prefixo}-antes`} type="number" min="0" max={q.peso} step="0.01" required value={e.antes} onChange={v => editar(q.id, { antes: v.target.value })} /></>}
                  <label htmlFor={`${prefixo}-pontos`}>Novos pontos · questão {q.numero}</label>
                  <input id={`${prefixo}-pontos`} type="number" min="0" max={q.peso} step="0.01" required value={e.pontos} onChange={v => editar(q.id, { pontos: v.target.value })} />
                </>}
              </>}
            </>}
          </div>; })}
          <label htmlFor="justificativa">Justificativa</label>
          <p id="aviso-justificativa">Use de 10 a 500 caracteres. Não escreva dado de saúde ou assunto pessoal.</p>
          <textarea id="justificativa" aria-describedby="aviso-justificativa" value={justificativa} minLength={10} maxLength={500} required onChange={e => { setJustificativa(e.target.value); setConferindo(false); }} />
          <p>Antes: {ausente ? 'Ausente' : `${numero(nota?.valor ?? 0)} pontos`}. Depois: {previa ? `${numero(previa.total)} pontos (prévia)` : 'marque as questões e confira os pontos'}.</p>
          <button type="submit" disabled={justificativa.trim().length < 10}>Conferir correção</button>
        </fieldset>
      </form>
      {(conferindo || reenvio) && <div className={styles.confirmacao}>
        <h2>Confirmar correção</h2><p>A direção será avisada e a troca fica registrada</p>
        <p>O total definitivo será recalculado pelo banco. Se uma questão escrita já foi corrigida, o banco usa os pontos registrados na última correção.</p>
        <button disabled={ocupado} onClick={() => void enviar()}>{ocupado ? 'Salvando…' : reenvio ? 'Repetir mesmo pedido' : 'Confirmar correção'}</button>
        {!reenvio && <button className="secundario" disabled={ocupado} onClick={() => setConferindo(false)}>Voltar às questões</button>}
      </div>}
      <section aria-labelledby="historico-titulo"><h2 id="historico-titulo">Histórico desta nota</h2>
        {erroHistorico && <p role="alert">{erroHistorico} <button disabled={lendo} onClick={() => void lerHistorico(prova, cursor ?? undefined)}>Tentar carregar histórico</button></p>}
        {!lendo && !erroHistorico && !historico.length && <p>Nenhuma correção encontrada nas páginas consultadas.</p>}
        {lendo && <p role="status">Carregando histórico…</p>}
        <ol>{historico.map(h => <li key={h.id}><p>{h.valorAntes === null ? 'Ausente' : numero(h.valorAntes)} → {numero(h.valorDepois)} pontos</p><p>{h.justificativa}</p><p>{h.professor || (h.minha ? 'Você' : 'Professor')} · <time dateTime={h.corrigidaEm}>{data(h.corrigidaEm)}</time></p></li>)}</ol>
        {cursor && <button disabled={lendo} onClick={() => void lerHistorico(prova, cursor)}>Consultar próxima página</button>}
      </section>
    </>}
  </section>;
}
