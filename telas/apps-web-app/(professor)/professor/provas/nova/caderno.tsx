import { LETRAS } from './dominio';
import type { QuestaoTela } from './assistente-tipos';
import styles from './nova.module.css';

const SO_CADERNO = '@media print { body * { visibility: hidden !important; } [data-caderno], [data-caderno] * { visibility: visible !important; } [data-caderno] { position: absolute; left: 0; top: 0; width: 100%; } }';

/** Caderno de questões para a impressão do navegador. Sem gabarito e sem marca de IA. */
export function Caderno({ titulo, disciplina, data, questoes }: { titulo: string; disciplina: string; data: string; questoes: QuestaoTela[] }) {
  return <section className={styles.caderno} data-caderno aria-hidden="true">
    <style>{SO_CADERNO}</style>
    <h1>{titulo || 'Prova'}</h1>
    <p>{[disciplina, data].filter(Boolean).join(' · ')}</p>
    <p>Nome: ______________________________________</p>
    <ol>{questoes.map((q, i) => q.enunciado.trim() ? <li key={q.uid} value={i + 1}>
      <p>{q.enunciado}</p>
      {q.tipo === 'objetiva' ? <ul>{LETRAS.map(l => <li key={l}>{l}) {q.alternativas[l]}</li>)}</ul> : <p className={styles.linhas}>&nbsp;</p>}
    </li> : null)}</ol>
  </section>;
}
