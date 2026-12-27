import type { OpcoesEscopo } from '../lib/importar/opcoes';

/** Escola e ano letivo da importação. O servidor revalida os dois ao gravar. */
export function SeletorEscopo({ opcoes, valor }: { opcoes: OpcoesEscopo; valor?: { escolaId: string; anoLetivo: number } }) {
  const unica = opcoes.escolas.length === 1;
  return <>
    <label>Escola<select name="escolaId" required defaultValue={valor?.escolaId ?? (unica ? opcoes.escolas[0]!.id : '')}>
      {!unica && <option value="" disabled>Selecione a escola</option>}
      {opcoes.escolas.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
    </select></label>
    <label>Ano letivo<select name="anoLetivo" required defaultValue={valor?.anoLetivo ?? opcoes.anos[0]}>
      {opcoes.anos.map(a => <option key={a} value={a}>{a}</option>)}
    </select></label>
  </>;
}
