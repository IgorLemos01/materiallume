'use client';
import { LETRAS } from './dominio';
import { NOME_DIFICULDADE, type Dificuldade, type QuestaoTela, type TemaTela } from './assistente-tipos';
import { HabilidadeBncc } from '../../../../../components/habilidade-bncc';
import styles from './nova.module.css';

export const texto = { spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off', autoComplete: 'off' } as const;

export const vazia = (tipo: 'objetiva' | 'escrita'): QuestaoTela => ({
  uid: crypto.randomUUID(), tipo, enunciado: '', gabarito: '', habilidade: '', dificuldade: 'media',
  alternativas: { A: '', B: '', C: '', D: '', E: '' },
});

/** Campos de uma questão. `n` é o número que o professor vê; ids únicos por `uid`. */
export function CamposQuestao({ q, n, mudar, trocarTipo = true, temas = [] }: { q: QuestaoTela; n: number | string; mudar: (p: Partial<QuestaoTela>) => void; trocarTipo?: boolean; temas?: TemaTela[] }) {
  const id = (c: string) => `${c}-${q.uid}`;
  return <div className={styles.campos}>
    {trocarTipo && <div><label htmlFor={id('tipo')}>Tipo da questão {n}</label>
      <select id={id('tipo')} value={q.tipo} onChange={e => mudar({ tipo: e.target.value as QuestaoTela['tipo'], gabarito: '' })}>
        <option value="objetiva">Objetiva</option><option value="escrita">Escrita</option></select></div>}
    <div><label htmlFor={id('enun')}>Enunciado da questão {n}</label>
      <textarea id={id('enun')} rows={3} maxLength={4000} value={q.enunciado} onChange={e => mudar({ enunciado: e.target.value })} {...texto} /></div>
    {q.tipo === 'objetiva' && <fieldset className={styles.alternativas}><legend>Alternativas da questão {n}</legend>
      {LETRAS.map(l => <div key={l}><label htmlFor={id(`alt${l}`)}>Alternativa {l}</label>
        <input id={id(`alt${l}`)} maxLength={1000} value={q.alternativas[l]} onChange={e => mudar({ alternativas: { ...q.alternativas, [l]: e.target.value } })} {...texto} /></div>)}
    </fieldset>}
    {q.tipo === 'objetiva'
      ? <div><label htmlFor={id('gab')}>Gabarito da questão {n}</label>
          <select id={id('gab')} value={q.gabarito} required onChange={e => mudar({ gabarito: e.target.value, conferirGabarito: false })}><option value="">Escolha</option>{LETRAS.map(l => <option key={l}>{l}</option>)}</select></div>
      : <div><label htmlFor={id('gab')}>Resposta esperada da questão {n}</label>
          <input id={id('gab')} maxLength={2000} value={q.gabarito} onChange={e => mudar({ gabarito: e.target.value })} {...texto} /></div>}
    <div><label htmlFor={id('hab')}>Habilidade BNCC da questão {n} (opcional)</label>
      <input id={id('hab')} maxLength={20} placeholder="EF06MA01" value={q.habilidade} onChange={e => mudar({ habilidade: e.target.value.toUpperCase() })} {...texto} />
      {q.habilidade.trim() && <div><HabilidadeBncc codigo={q.habilidade} /></div>}</div>
    {temas.length > 0 && <div><label htmlFor={id('tema')}>Tema da questão {n} (opcional)</label>
      <select id={id('tema')} value={q.temaId ?? q.origem?.conteudoId ?? ''} onChange={e => mudar({ temaId: e.target.value || undefined })}>
        <option value="">Sem tema</option>{temas.map(t => <option key={t.id} value={t.id}>{t.tema}</option>)}</select></div>}
    <div><label htmlFor={id('dif')}>Dificuldade da questão {n}</label>
      <select id={id('dif')} value={q.dificuldade} onChange={e => mudar({ dificuldade: e.target.value as Dificuldade })}>
        {(Object.keys(NOME_DIFICULDADE) as Dificuldade[]).map(d => <option key={d} value={d}>{NOME_DIFICULDADE[d]}</option>)}</select></div>
  </div>;
}

export function Origem({ q }: { q: QuestaoTela }) {
  if (!q.origem) return null;
  return <details className={styles.origem}><summary>De onde veio</summary>
    <p>Tema: {q.origem.tema}{q.origem.periodo && <> · {q.origem.periodo}</>}</p>
    <blockquote>{q.origem.trecho}</blockquote></details>;
}

export function Editor({ questoes, temas, mudar, mover, remover }: {
  questoes: QuestaoTela[]; temas: TemaTela[]; mudar: (uid: string, p: Partial<QuestaoTela>) => void; mover: (uid: string, d: -1 | 1) => void; remover: (uid: string) => void;
}) {
  return <ol className={styles.questoes}>{questoes.map((q, i) => {
    const n = i + 1;
    return <li key={q.uid} className={styles.questao}>
      <div className={styles.cabecalho}><h3>Questão {n}</h3>
        {q.origem && <span className={styles.selo}>Sugerida pela IA · aprovada</span>}</div>
      <CamposQuestao q={q} n={n} temas={temas} mudar={p => mudar(q.uid, p)} />
      <Origem q={q} />
      <div className={styles.acoes}>
        <button className="secundario" type="button" onClick={() => mover(q.uid, -1)} disabled={i === 0} aria-label={`Subir a questão ${n}`}>Subir</button>
        <button className="secundario" type="button" onClick={() => mover(q.uid, 1)} disabled={i === questoes.length - 1} aria-label={`Descer a questão ${n}`}>Descer</button>
        <button className="secundario" type="button" onClick={() => remover(q.uid)} aria-label={`Remover a questão ${n}`}>Remover</button>
      </div>
    </li>;
  })}</ol>;
}
