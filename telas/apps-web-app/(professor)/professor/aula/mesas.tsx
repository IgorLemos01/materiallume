'use client';
import { useFocoErro } from '../../../../components/envio-formulario';
import { useEffect, useRef, useState, useTransition } from 'react';
import { mexerNaMesaAcao } from './acoes';
import type { AlunoDaTurma, AulaVista, Retorno } from './dominio';
import { ChamarAoQuadro, type QuadroDoProfessor } from './quadro';
import css from './aula.module.css';

import { LIMITE_ALUNOS_POR_APARELHO as LIMITE } from '../../../../../../packages/contracts/src/sala-aula';

/** Distribui os alunos pelas mesas com botões e listas (sem arrastar). Cada toque é um pedido ao motor. */
export function Mesas({ quadro, aula, escolaId, alunos, erroAlunos, aoMudar }: {
  quadro?: QuadroDoProfessor; aula: AulaVista; escolaId: string; alunos: AlunoDaTurma[]; erroAlunos?: string; aoMudar: (r: Retorno) => void;
}) {
  const [ocupado, comecar] = useTransition();
  const [aviso, setAviso] = useState('');
  const [falhou, setFalhou] = useState(false);
  const [escolhas, setEscolhas] = useState<Record<string, string>>({});
  const erroRef = useFocoErro(!ocupado && falhou && aviso, ocupado);
  const [busca, setBusca] = useState('');
  const buscaRef = useRef<HTMLInputElement>(null);
  const nome = (id: string) => alunos.find((a) => a.id === id)?.nome ?? 'Aluno';
  const comMesa = new Set(aula.aparelhos.flatMap((a) => a.alunoIds));
  const semMesa = alunos.filter((a) => !comMesa.has(a.id));
  const mesas = aula.aparelhos.filter((a) => a.mesa !== null);

  const mexer = (dispositivoId: string, alunoId: string, acao: 'por' | 'tirar') => comecar(async () => {
    const r = await mexerNaMesaAcao({ aulaId: aula.aulaId, escolaId, dispositivoId, alunoId, acao }).catch(() => ({ erro: 'Não foi possível mover. Sua seleção continua aqui. Tente novamente.' } as Retorno));
    setFalhou(!!r.erro);
    setAviso(r.erro ?? (acao === 'por' ? `${nome(alunoId)} entrou na mesa.` : `${nome(alunoId)} saiu da mesa.`));
    aoMudar(r);
    if (!r.erro) { setEscolhas(es => { const novas = { ...es }; delete novas[alunoId]; return novas; }); buscaRef.current?.focus(); }
  });

  return (
    <section className={css.cartao} aria-labelledby="mesas-titulo">
      <h2 id="mesas-titulo">Mesas</h2>
      {erroAlunos && <p role="alert" className={css.erro}>{erroAlunos}</p>}
      <p ref={erroRef} tabIndex={-1} role="status" aria-live="polite" className={css.aviso}>{aviso}</p>
      {mesas.length === 0 ? <p>Nenhuma mesa entrou ainda.</p> : (
        <ul className={css.mesas}>
          {mesas.map((m) => (
            <li key={m.id} className={`${css.mesa} ${quadro?.estado.atual?.dispositivoId === m.id ? css.mesaNoQuadro : ''}`}>
              <h3>Mesa {m.mesa} <span className={css.contagem}>{m.alunoIds.length} de {LIMITE}</span></h3>
              {quadro && <ChamarAoQuadro quadro={quadro} dispositivoId={m.id} mesa={m.mesa} />}
              {m.alunoIds.length === 0 ? <p>Sem alunos.</p> : (
                <ul className={css.lista}>
                  {m.alunoIds.map((id) => (
                    <li key={id} className={css.linha}>
                      <span>{nome(id)}</span>
                      <button type="button" className="secundario" disabled={ocupado} onClick={() => mexer(m.id, id, 'tirar')} aria-label={`Tirar ${nome(id)} da mesa ${m.mesa}`}>Tirar</button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      <h3>Sem mesa ({semMesa.length})</h3>
      <label htmlFor="buscar-aluno">Buscar aluno sem mesa</label>
      <input ref={buscaRef} id="buscar-aluno" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
      {semMesa.length === 0 ? <p>Todos os alunos estão em uma mesa.</p> : (
        <ul className={css.lista} data-testid="sem-mesa">
          {semMesa.filter((a) => a.nome.toLocaleLowerCase('pt-BR').includes(busca.toLocaleLowerCase('pt-BR'))).map((a) => (
            <li key={a.id} className={css.linha}>
              <span>{a.nome}</span>
              <select
                aria-label={`Mesa de ${a.nome}`} value={escolhas[a.id] ?? ''} disabled={ocupado || mesas.length === 0}
                onChange={(e) => { const mesa = e.target.value; setEscolhas(es => ({ ...es, [a.id]: mesa })); if (mesa) mexer(mesa, a.id, 'por'); }}
              >
                <option value="">Pôr na mesa…</option>
                {mesas.map((m) => <option key={m.id} value={m.id} disabled={m.alunoIds.length >= LIMITE}>Mesa {m.mesa}{m.alunoIds.length >= LIMITE ? ' (cheia)' : ''}</option>)}
              </select>
              {escolhas[a.id] && <button type="button" disabled={ocupado} onClick={() => mexer(escolhas[a.id]!, a.id, 'por')}>Tentar mover {a.nome} novamente</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Antes de fechar: quem não está em mesa fica ausente, a não ser que o professor marque "presente sem mesa". */
export function ConferirAusentes({ semMesa, encerrando, cancelar, marcar, marcando, aulaId, escolaId, children }: {
  semMesa: AlunoDaTurma[]; encerrando: boolean; cancelar: () => void;
  marcar: (formData: FormData) => void; marcando: boolean;
  aulaId: string; escolaId: string; children: React.ReactNode;
}) {
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => { titulo.current?.focus(); }, []);
  return (
    <section aria-labelledby="ausentes-titulo" className={css.conferencia}>
      <h3 ref={titulo} tabIndex={-1} id="ausentes-titulo">Conferir ausentes ({semMesa.length})</h3>
      <p>Estes alunos não estão em nenhuma mesa. Marque quem está presente sem mesa; os demais ficarão ausentes.</p>
      {semMesa.length === 0 ? <p>Todos conferidos.</p> : (
        <ul className={css.lista}>{semMesa.map((a) => (
          <li key={a.id} className={css.linha}>
            <span>{a.nome}</span>
            <form action={marcar}>
              <input type="hidden" name="aulaId" value={aulaId} />
              <input type="hidden" name="escolaId" value={escolaId} />
              <input type="hidden" name="alunoId" value={a.id} />
              <button type="submit" disabled={marcando || encerrando}>Presente sem mesa</button>
            </form>
          </li>
        ))}</ul>
      )}
      <div className={css.acoes}>
        <button type="button" onClick={cancelar} disabled={encerrando}>Voltar às mesas</button>
        {children}
      </div>
    </section>
  );
}
