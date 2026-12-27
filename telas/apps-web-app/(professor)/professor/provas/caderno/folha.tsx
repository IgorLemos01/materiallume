'use client';
import type { ReactNode } from 'react';
import { LETRAS } from '../nova/dominio';
import type { ProvaCaderno } from './dominio';
import styles from './caderno.module.css';

/** A4, preto e branco. O título vai no topo e o número da página no rodapé de cada folha impressa. */
const imprimir = (titulo: string) => `@page { size: A4; margin: 18mm 15mm 20mm; @top-center { content: ${JSON.stringify(titulo)}; font-size: 10pt; } @bottom-center { content: "Página " counter(page) " de " counter(pages); font-size: 10pt; } }
@media print { body * { visibility: hidden !important; } [data-caderno], [data-caderno] * { visibility: visible !important; } [data-caderno] { position: absolute; left: 0; top: 0; width: 100%; } }`;

export function Folha({ prova, gabarito, alternar, voltar }: { prova: ProvaCaderno; gabarito: boolean; alternar: ReactNode; voltar: ReactNode }) {
  return <>
    <div className={styles.acoes}>
      <button type="button" onClick={() => window.print()}>{gabarito ? 'Imprimir o gabarito' : 'Imprimir o caderno de questões'}</button>
      {alternar}
    </div>
    {voltar}
    <section className={styles.folha} data-caderno aria-label={gabarito ? 'Gabarito para impressão' : 'Caderno para impressão'}>
      <style>{imprimir(gabarito ? `${prova.titulo} · Gabarito` : prova.titulo)}</style>
      <h2>{prova.titulo}{gabarito ? ' · Gabarito' : ''}</h2>
      <p>{prova.disciplina} · {prova.data}</p>
      {!gabarito && <p className={styles.campos}>Nome: ____________________________________ Data: ____/____/________</p>}
      <ol>{prova.questoes.map(q => <li key={q.numero} value={q.numero}>
        {gabarito
          ? <p>Resposta: <strong>{q.gabarito || 'sem gabarito'}</strong></p>
          : <>
            <p>{q.enunciado ?? 'Enunciado não guardado para esta questão.'}</p>
            {q.tipo === 'objetiva' && q.alternativas
              ? <ul>{LETRAS.map(l => <li key={l}>{l}) {q.alternativas![l]}</li>)}</ul>
              : q.tipo === 'escrita' ? <p className={styles.linhas} /> : null}
          </>}
      </li>)}</ol>
    </section>
  </>;
}
