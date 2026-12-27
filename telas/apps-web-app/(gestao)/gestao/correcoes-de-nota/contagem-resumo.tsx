import React from 'react';
import type { Contagem } from './contagem';
export function ContagemResumo({ dados }: { dados: Contagem }) {
  return <section aria-label="Correções de nota">
    <h2>Correções de nota</h2>
    {dados.estado === 'pronto' ? <>
      {dados.escolas.length ? <ul>{dados.escolas.map(e => <li key={e.escola_id}>{e.escola}: {e.total} {e.total === 1 ? 'correção' : 'correções'}{dados.tipo === 'nao-vistas' ? (e.total === 1 ? ' não vista' : ' não vistas') : ' no total'}</li>)}</ul> : <p>Nenhuma escola disponível.</p>}
      <p>O aviso aparece dentro do sistema.</p>
    </> : <p role="status">{dados.estado === 'indisponivel' ? 'Contagem de correções ainda não disponível. As outras telas continuam funcionando.' : dados.estado === 'sem-permissao' ? 'Confirme seu acesso de direção ou secretaria e o segundo fator para consultar a contagem.' : 'Não foi possível consultar a contagem de correções. Tente novamente.'}</p>}
  </section>;
}
