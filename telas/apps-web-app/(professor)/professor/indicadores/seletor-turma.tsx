'use client';

import { parametrosPeriodo, type Periodo } from '../../../(gestao)/gestao/indicadores/periodo';
import { useEffect } from 'react';

/** Só sobrevive à navegação de mesma origem: o formulário recarrega a página. */
export const CHAVE_FOCO = 'lume:indicadores:foco';

type Opcao = { id: string; rotulo: string };

export function SeletorTurma({ turmas, turmaId, periodo }: { turmas: Opcao[]; turmaId: string; periodo?: Periodo }) {
  function prepararFoco() {
    try { sessionStorage.setItem(CHAVE_FOCO, '1'); } catch { /* navegador sem armazenamento: segue sem foco */ }
  }

  return (
    <section aria-labelledby="escolher-turma">
      <h2 id="escolher-turma">Escolher turma</h2>
      <p className="introducao">
        Você dá aula em mais de uma turma. Escolha qual quer ver. O endereço guarda a escolha para você salvar o link.
      </p>
      <form method="get" action="/professor/indicadores" className="em-linha">
        {periodo && Object.entries(parametrosPeriodo(periodo)).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
        <div>
          <label htmlFor="turma">Turma</label>
          <select id="turma" name="turma" defaultValue={turmaId} required
            onKeyDown={(event) => { if (event.key === 'Enter') prepararFoco(); }}>
            <option value="">Selecione a turma</option>
            {turmas.map((turma) => <option key={turma.id} value={turma.id}>{turma.rotulo}</option>)}
          </select>
        </div>
        <button type="submit" onClick={prepararFoco}>Ver indicadores</button>
      </form>
    </section>
  );
}

/** Depois de escolher, o foco vai para o título do painel (ou para o erro), nunca para o começo da página. */
export function FocoAoTrocarDeTurma() {
  useEffect(() => {
    let pediuFoco = false;
    try {
      pediuFoco = sessionStorage.getItem(CHAVE_FOCO) === '1';
      if (pediuFoco) sessionStorage.removeItem(CHAVE_FOCO);
    } catch { /* sem armazenamento: não mexe no foco */ }
    if (!pediuFoco) return;
    const alvo = document.getElementById('titulo-painel')
      ?? document.querySelector<HTMLElement>('[data-foco-ao-trocar]');
    alvo?.focus();
  }, []);
  return null;
}
