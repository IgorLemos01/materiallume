'use client';
import { useEffect, useMemo, useState } from 'react';
import { consultarAssistente } from '../nova/assistente';
import { useTemas } from '../nova/painel-assistente';
import { LETRAS } from '../nova/dominio';
import { CamposQuestao, Origem, vazia } from '../nova/questao';
import { HabilidadeBncc } from '../../../../../components/habilidade-bncc';
import type { QuestaoTela } from '../nova/assistente-tipos';
import type { SegundaChamadaQuestao } from '../../../../../../../packages/contracts/src/segunda-chamada';
import { agrupar, montar, type Vaga } from './dominio';
import styles from '../nova/nova.module.css';

export type Escolha = { modo: 'mesmas' } | { modo: 'novas'; questoes: SegundaChamadaQuestao[] | null };
const brData = (iso: string) => iso.split('-').reverse().join('/');
const completa = (q: QuestaoTela) => !!q.enunciado.trim() && !!q.gabarito.trim() && (q.tipo !== 'objetiva' || (/^[A-E]$/.test(q.gabarito) && LETRAS.every(l => q.alternativas[l].trim())));

/** Questões da segunda chamada. Padrão: questões novas, uma a uma. Nada da IA entra sem Aprovar; nenhum dado de aluno é enviado. */
export function QuestoesNovas({ turmaId, disciplina, vagas, data, aoMudar, semMesmas = false, nomeProva = 'segunda chamada' }: {
  turmaId: string; disciplina: string; vagas: Vaga[]; data: string; aoMudar: (e: Escolha) => void;
  /** Recuperação não tem prova de origem: só questões novas. */ semMesmas?: boolean; nomeProva?: string;
}) {
  const [modo, setModo] = useState<'novas' | 'mesmas'>('novas');
  const { temas, erro: erroTemas } = useTemas(turmaId, disciplina);
  const [propostas, setPropostas] = useState<Record<number, QuestaoTela | undefined>>({});
  const [aprovadas, setAprovadas] = useState<Record<number, QuestaoTela | undefined>>({});
  const [editando, setEditando] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState('');
  const grupos = useMemo(() => agrupar(vagas, temas ?? []), [vagas, temas]);
  const mesma = useMemo(() => Object.fromEntries(grupos.flatMap(g => g.numeros.map(n => [n, g.mesmaHabilidade]))) as Record<number, boolean>, [grupos]);
  // Vaga escrita à mão sem tema que case: a habilidade da origem vale mesmo assim.
  const escritaPeloProfessor = (n: number) => !!aprovadas[n] && !aprovadas[n]!.origem;
  useEffect(() => {
    if (modo === 'mesmas') { aoMudar({ modo: 'mesmas' }); return; }
    const m = { ...mesma }; for (const v of vagas) if (escritaPeloProfessor(v.numero)) m[v.numero] = true;
    aoMudar({ modo: 'novas', questoes: montar(vagas, aprovadas, m) });
  }, [modo, aprovadas, vagas, mesma]); // eslint-disable-line react-hooks/exhaustive-deps

  async function pedir() {
    setOcupado(true); setAviso('');
    const novas: Record<number, QuestaoTela> = {};
    let falha = '';
    for (const g of grupos) {
      if (!g.itemIds.length) { falha = semMesmas ? 'Não há tema já dado no cronograma. Escreva as questões.' : 'Não há tema já dado no cronograma. Escreva as questões ou reaproveite as da origem.'; continue; }
      const r = await consultarAssistente({ turmaId, disciplina, data: brData(data), rascunho: [], pedido: { tipo: 'sugerir', itemIds: g.itemIds, objetivas: g.tipo === 'objetiva' ? g.numeros.length : 0, escritas: g.tipo === 'escrita' ? g.numeros.length : 0 } })
        .catch(() => ({ ok: false as const, mensagem: 'A IA não está disponível agora.' }));
      if (!r.ok || r.tipo !== 'questoes') { falha = r.ok ? 'Resposta inesperada.' : r.mensagem; continue; }
      r.questoes.filter(q => q.tipo === g.tipo).forEach((q, i) => { const n = g.numeros[i]; if (n !== undefined) novas[n] = q; });
    }
    setOcupado(false);
    setPropostas(p => ({ ...p, ...Object.fromEntries(Object.entries(novas).filter(([n]) => !aprovadas[Number(n)])) }));
    setAviso(falha || (Object.keys(novas).length ? 'As questões chegaram. Aprove uma a uma.' : 'Nenhuma questão válida veio. Tente de novo ou escreva a sua.'));
  }
  const mudar = (n: number, p: Partial<QuestaoTela>) => setPropostas(x => ({ ...x, [n]: { ...x[n]!, ...p } }));
  const aprovar = (n: number) => { const q = propostas[n]; if (!q) return; setAprovadas(a => ({ ...a, [n]: q })); setPropostas(p => ({ ...p, [n]: undefined })); setEditando(null); };
  const desfazer = (n: number) => { const q = aprovadas[n]; setAprovadas(a => ({ ...a, [n]: undefined })); if (q?.origem) setPropostas(p => ({ ...p, [n]: q })); };
  const faltam = vagas.filter(v => !aprovadas[v.numero]).length;

  return <section aria-labelledby="tit-questoes">
    <h2 id="tit-questoes">Questões</h2>
    {!semMesmas && <fieldset><legend>Como montar as questões</legend>
      <label><input type="radio" name="modo" checked={modo === 'novas'} onChange={() => setModo('novas')} />Questões novas, equivalentes às da prova de origem</label>
      <label><input type="radio" name="modo" checked={modo === 'mesmas'} onChange={() => setModo('mesmas')} />As mesmas questões da origem</label>
    </fieldset>}
    {modo === 'mesmas' && <p role="note"><strong>Atenção:</strong> são as mesmas questões que já circularam. Quem fez a primeira chamada pode ter passado o conteúdo adiante.</p>}
    {modo === 'novas' && <>
      <p>{semMesmas ? 'Cada questão cobre uma habilidade com menor acerto da turma no ano.' : 'Cada questão nova fica no mesmo lugar, com o mesmo tipo, peso e habilidade da original.'} Nenhum dado de aluno vai para a IA.</p>
      {erroTemas && <p role="alert">{erroTemas}</p>}
      <button type="button" className="secundario" onClick={() => void pedir()} disabled={ocupado || !data || !temas?.length}>Pedir questões ao assistente</button>
      {!data && <p>Escolha a data da {nomeProva} para pedir questões.</p>}
      {temas && !temas.length && <p>{semMesmas ? 'Sem cronograma cadastrado. Escreva as questões.' : 'Sem cronograma cadastrado. Escreva as questões ou reaproveite as da origem.'}</p>}
      <div role="status" aria-live="polite">{ocupado ? 'Pensando… Isso pode levar alguns segundos.' : aviso}</div>
      <ul className={styles.questoes}>{vagas.map(v => {
        const p = propostas[v.numero]; const a = aprovadas[v.numero];
        const rotulo = `Questão ${v.numero} · ${v.tipo === 'objetiva' ? 'objetiva' : 'escrita'} · peso ${v.peso.toLocaleString('pt-BR')}`;
        return <li key={v.numero} className={styles.questao}>
          <h3>{rotulo}</h3>
          {v.habilidade && <p><HabilidadeBncc codigo={v.habilidade} /></p>}
          {a ? <>
            <p>{a.enunciado}</p>{a.tipo === 'objetiva' && <ul className={styles.lista}>{LETRAS.map(l => <li key={l}><strong>{l})</strong> {a.alternativas[l]}</li>)}</ul>}
            <p>{a.origem ? 'Aprovada.' : 'Escrita por você.'} Gabarito: {a.gabarito}</p>
            <button type="button" className="secundario" onClick={() => desfazer(v.numero)}>Desfazer aprovação da questão {v.numero}</button>
          </> : p ? <>
            {p.origem && <span className={styles.selo}>Sugerida pela IA</span>}
            {editando === v.numero ? <CamposQuestao q={p} n={v.numero} trocarTipo={false} mudar={x => mudar(v.numero, x)} /> : <>
              <p>{p.enunciado || 'Sem enunciado.'}</p>
              {p.tipo === 'objetiva' && <ul className={styles.lista}>{LETRAS.map(l => <li key={l}><strong>{l})</strong> {p.alternativas[l]}</li>)}</ul>}
              <p>Gabarito: {p.gabarito || 'sem'}</p>
            </>}
            {p.origem && <Origem q={p} />}
            <div className={styles.acoes}>
              <button type="button" disabled={!completa(p)} onClick={() => aprovar(v.numero)} aria-label={`Aprovar a questão ${v.numero}`}>Aprovar</button>
              <button type="button" className="secundario" onClick={() => setEditando(editando === v.numero ? null : v.numero)} aria-label={`${editando === v.numero ? 'Fechar edição da' : 'Editar a'} questão ${v.numero}`}>{editando === v.numero ? 'Fechar edição' : 'Editar'}</button>
              <button type="button" className="secundario" onClick={() => { setPropostas(x => ({ ...x, [v.numero]: undefined })); setEditando(null); }} aria-label={`Recusar a questão ${v.numero}`}>Recusar</button>
            </div>
            {!completa(p) && <p>Para aprovar, preencha enunciado{p.tipo === 'objetiva' ? ', as cinco alternativas e o gabarito' : ' e resposta esperada'}.</p>}
          </> : <button type="button" className="secundario" onClick={() => { setPropostas(x => ({ ...x, [v.numero]: vazia(v.tipo) })); setEditando(v.numero); }}>Escrever a questão {v.numero}</button>}
        </li>;
      })}</ul>
      <p role="status">{faltam ? faltam === 1 ? 'Falta 1 questão para aprovar.' : `Faltam ${faltam} questões para aprovar.` : 'Todas as questões foram aprovadas.'}</p>
    </>}
  </section>;
}
