'use client';
import { useFocoErro } from '../../../../../components/envio-formulario';
import { useEffect, useRef, useState } from 'react';
import { consultarAssistente, listarTemas } from './assistente';
import { dataParaIso, LETRAS } from './dominio';
import { NOME_DIFICULDADE, type Dificuldade, type QuestaoTela, type RespostaAssistente, type TemaTela } from './assistente-tipos';
import { CamposQuestao, Origem } from './questao';
import { HabilidadeBncc } from '../../../../../components/habilidade-bncc';
import type { Campos } from './rascunho';
import styles from './nova.module.css';

const paraEnvio = (q: QuestaoTela) => ({ tipo: q.tipo, enunciado: q.enunciado, alternativas: q.alternativas, gabarito: q.gabarito, habilidade: q.habilidade, dificuldade: q.dificuldade, ...(q.origem ? { trecho: q.origem.trecho } : {}), ...((q.temaId ?? q.origem?.conteudoId) ? { conteudoId: q.temaId ?? q.origem?.conteudoId } : {}) });

/** Painel ao lado da prova. Nada aqui altera a prova: as sugestões vão para `receber` e esperam aprovação. */
export function useTemas(turmaId: string, disciplina: string) {
  const [temas, setTemas] = useState<TemaTela[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const n = useRef(0);
  useEffect(() => {
    setTemas(null); setErro(null);
    if (!turmaId || !disciplina) return;
    const id = ++n.current;
    const t = setTimeout(async () => {
      const r = await listarTemas({ turmaId, disciplina }).catch(() => ({ ok: false as const, mensagem: 'Não foi possível ler o cronograma. Tente novamente.' }));
      if (id !== n.current) return;
      if (r.ok) setTemas(r.temas); else setErro(r.mensagem);
    }, 500);
    return () => clearTimeout(t);
  }, [turmaId, disciplina]);
  return { temas, erro };
}

export function Assistente({ campos, questoes, pendentes, receber, temas, erroTemas }: {
  campos: Campos; questoes: QuestaoTela[]; pendentes: QuestaoTela[]; receber: (q: QuestaoTela[]) => void; temas: TemaTela[] | null; erroTemas: string | null;
}) {
  const [dicas, setDicas] = useState<string[] | null>(null);
  const [erroDicas, setErroDicas] = useState<string | null>(null);
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const [objetivas, setObjetivas] = useState(5);
  const [escritas, setEscritas] = useState(0);
  const [dificuldade, setDificuldade] = useState<'' | Dificuldade>('');
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ erro: boolean; linhas: string[] } | null>(null);
  const erroRef = useFocoErro<HTMLDivElement>(aviso?.erro, aviso);
  const disciplina = campos.disciplina.trim();
  const dataOk = !!dataParaIso(campos.data);

  useEffect(() => { setDicas(null); setEscolhidos(e => e.filter(id => temas?.some(x => x.id === id))); }, [temas]);

  // Dicas: sem IA, calculadas no servidor. Mudam com o rascunho.
  const rascunho = JSON.stringify(questoes.map(paraEnvio));
  const chamada = useRef(0);
  useEffect(() => {
    if (!temas?.length || !dataOk) { setDicas(null); return; }
    const n = ++chamada.current;
    const t = setTimeout(async () => {
      const r = await consultarAssistente({ turmaId: campos.turmaId, disciplina, data: campos.data, rascunho: JSON.parse(rascunho), pedido: { tipo: 'dicas' } }).catch(() => ({ ok: false as const, mensagem: 'Não foi possível carregar as dicas agora.' }));
      if (n !== chamada.current) return;
      if (r.ok && r.tipo === 'dicas') { setDicas(r.dicas); setErroDicas(null); } else { setDicas(null); setErroDicas(r.ok ? null : r.mensagem); }
    }, 700);
    return () => clearTimeout(t);
  }, [temas, dataOk, campos.data, campos.turmaId, disciplina, rascunho]);

  const objetivasNaProva = questoes.filter(q => q.tipo === 'objetiva').length + pendentes.filter(q => q.tipo === 'objetiva').length;
  async function pedir(tipo: 'sugerir' | 'montar') {
    const ids = escolhidos.length ? escolhidos : (temas ?? []).filter(t => t.situacao === 'dado').map(t => t.id);
    if (!ids.length) { setAviso({ erro: true, linhas: ['Escolha ao menos um tema.'] }); return; }
    if (!dataOk) { setAviso({ erro: true, linhas: ['Informe a data da prova em DD/MM/AAAA.'] }); return; }
    setOcupado(true); setAviso(null);
    let r: RespostaAssistente;
    try {
      r = await consultarAssistente({ turmaId: campos.turmaId, disciplina, data: campos.data, rascunho: JSON.parse(rascunho), pedido: { tipo, itemIds: ids, objetivas, escritas, ...(dificuldade ? { dificuldade } : {}) } });
    } catch { r = { ok: false, mensagem: 'Não foi possível consultar o assistente agora. Você pode seguir sem ele.' }; }
    setOcupado(false);
    if (!r.ok || r.tipo !== 'questoes') { setAviso({ erro: true, linhas: [r.ok ? 'Resposta inesperada.' : r.mensagem] }); return; }
    receber(r.questoes);
    setAviso({ erro: false, linhas: [r.questoes.length ? `${r.questoes.length} ${r.questoes.length === 1 ? 'questão chegou' : 'questões chegaram'} para você aprovar.` : 'Nenhuma questão chegou.', ...(r.revisar ? ['Revise com atenção: a resposta veio de um modelo local.'] : []), ...r.avisos] });
  }

  const alternar = (id: string) => setEscolhidos(e => e.includes(id) ? e.filter(x => x !== id) : [...e, id]);
  return <aside className={styles.assistente} aria-labelledby="tit-assistente">
    <h2 id="tit-assistente">Assistente</h2>
    <p className={styles.ajuda}>Dicas e questões a partir do seu cronograma. Nada entra na prova sem a sua aprovação.</p>
    {!campos.turmaId || !disciplina ? <p>Escolha a turma e a disciplina para ver o cronograma.</p>
      : erroTemas ? <p role="alert" className={styles.erro}>{erroTemas}</p>
      : temas === null ? <p role="status">Carregando o cronograma…</p>
      : !temas.length ? <p>Esta disciplina ainda não tem cronograma. <a href="/professor/conteudo">Cadastrar o cronograma</a></p>
      : <>
        <section aria-labelledby="tit-dicas"><h3 id="tit-dicas">Dicas</h3>
          <div aria-live="polite">
            {!dataOk ? <p>Informe a data da prova para receber dicas.</p>
              : erroDicas ? <p>{erroDicas}</p>
              : dicas === null ? <p>Carregando dicas…</p>
              : dicas.length ? <ul>{dicas.map(d => <li key={d}>{d}</li>)}</ul> : <p>Sem dicas por enquanto. O rascunho cobre o cronograma.</p>}
          </div></section>
        <section aria-labelledby="tit-sugerir"><h3 id="tit-sugerir">Pedir questões</h3>
          <fieldset className={styles.temas}><legend>Temas</legend>
            {temas.map(t => <label key={t.id} className={styles.opcao}>
              <input type="checkbox" checked={escolhidos.includes(t.id)} onChange={() => alternar(t.id)} />
              <span>{t.tema}<small> · {t.periodo} · {t.situacao === 'dado' ? 'Dado' : 'Previsto'}</small></span></label>)}
          </fieldset>
          <p className={styles.ajuda}>Sem tema marcado, valem os temas já dados.</p>
          <div className={styles.linha}>
            <div><label htmlFor="qtd-obj">Objetivas</label><input id="qtd-obj" type="number" min={0} max={20} value={objetivas} onChange={e => setObjetivas(Math.max(0, Math.min(20, Number(e.target.value) || 0)))} /></div>
            <div><label htmlFor="qtd-esc">Escritas</label><input id="qtd-esc" type="number" min={0} max={2} value={escritas} onChange={e => setEscritas(Math.max(0, Math.min(2, Number(e.target.value) || 0)))} /></div>
            <div><label htmlFor="dif-ia">Dificuldade</label><select id="dif-ia" value={dificuldade} onChange={e => setDificuldade(e.target.value as '' | Dificuldade)}>
              <option value="">Qualquer</option>{(Object.keys(NOME_DIFICULDADE) as Dificuldade[]).map(d => <option key={d} value={d}>{NOME_DIFICULDADE[d]}</option>)}</select></div>
          </div>
          {objetivasNaProva + objetivas > 20 && <p className={styles.ajuda}>A folha permite até 20 objetivas. Aprove só o que couber.</p>}
          <div className={styles.acoes}>
            <button type="button" onClick={() => pedir('sugerir')} disabled={ocupado}>Sugerir questões</button>
            <button className="secundario" type="button" onClick={() => pedir('montar')} disabled={ocupado}>Montar prova para mim</button>
          </div>
        </section>
      </>}
    <div ref={erroRef} tabIndex={-1} role={aviso?.erro ? 'alert' : 'status'} aria-live="polite">
      {ocupado && <p>Pensando… Isso pode levar alguns segundos.</p>}
      {aviso && <ul className={aviso.erro ? styles.erro : styles.nota}>{aviso.linhas.map(l => <li key={l}>{l}</li>)}</ul>}
    </div>
  </aside>;
}

/** Questões que a IA trouxe. Só entram na prova depois de Aprovar. */
export function Sugestoes({ temas, itens, aprovar, aprovarTodas, recusar, mudar, bloqueioTodas }: {
  temas: TemaTela[]; itens: QuestaoTela[]; aprovar: (uid: string) => void; aprovarTodas: () => void; recusar: (uid: string) => void; mudar: (uid: string, p: Partial<QuestaoTela>) => void; bloqueioTodas: boolean;
}) {
  const [editando, setEditando] = useState<string | null>(null);
  if (!itens.length) return null;
  return <section aria-labelledby="tit-pendentes" className={styles.pendentes}>
    <h2 id="tit-pendentes">Sugestões da IA para aprovar ({itens.length})</h2>
    <p>Estas questões ainda não estão na prova. Leia cada uma antes de aprovar.</p>
    {bloqueioTodas && <p className={styles.destaque} role="note"><strong>Confira o gabarito.</strong> Há questão com gabarito para conferir: aprove uma a uma.</p>}
    <div className={styles.acoes}><button type="button" onClick={aprovarTodas} disabled={bloqueioTodas}>Aprovar todas</button></div>
    <ul className={styles.questoes}>{itens.map((q, i) => {
      const n = `S${i + 1}`;
      return <li key={q.uid} className={styles.questao}>
        <div className={styles.cabecalho}><h3>Sugestão {i + 1}</h3><span className={styles.selo}>Sugerida pela IA</span></div>
        {q.conferirGabarito && <p className={styles.destaque}><strong>Confira o gabarito.</strong> A conferência automática chegou a outra resposta.</p>}
        {editando === q.uid ? <CamposQuestao q={q} n={n} temas={temas} mudar={p => mudar(q.uid, p)} trocarTipo={false} /> : <>
          <p>{q.enunciado}</p>
          {q.tipo === 'objetiva' ? <ul className={styles.lista}>{LETRAS.map(l => <li key={l}><strong>{l})</strong> {q.alternativas[l]}</li>)}</ul> : null}
          <p>{q.tipo === 'objetiva' ? `Gabarito: ${q.gabarito}` : `Resposta esperada: ${q.gabarito}`}{q.habilidade && <> · <HabilidadeBncc codigo={q.habilidade} /></>} · {NOME_DIFICULDADE[q.dificuldade]}</p>
        </>}
        <Origem q={q} />
        <div className={styles.acoes}>
          <button type="button" onClick={() => { setEditando(null); aprovar(q.uid); }} aria-label={`Aprovar a sugestão ${i + 1}`}>Aprovar</button>
          <button className="secundario" type="button" onClick={() => setEditando(editando === q.uid ? null : q.uid)} aria-label={`${editando === q.uid ? 'Fechar edição da' : 'Editar a'} sugestão ${i + 1}`}>{editando === q.uid ? 'Fechar edição' : 'Editar'}</button>
          <button className="secundario" type="button" onClick={() => recusar(q.uid)} aria-label={`Recusar a sugestão ${i + 1}`}>Recusar</button>
        </div>
      </li>;
    })}</ul>
  </section>;
}
