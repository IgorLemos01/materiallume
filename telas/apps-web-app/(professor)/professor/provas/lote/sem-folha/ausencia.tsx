'use client';
import { useActionState, useEffect, useRef, useState } from 'react';
import { acaoAusente, type EstadoAusencia } from './acoes';
import { useFocoErro } from '../../../../../../components/envio-formulario';

type Props = {
  avaliacaoId: string; alunoId: string; nome: string; titulo: string; data: string;
  ausente: boolean; digitado: boolean; temNota: boolean; notaFechada: boolean;
};

/** Marcar/desfazer ausente. A confirmação diz o nome e a prova; o banco recusa quando já há resposta ou nota. */
export function Ausencia(p: Props) {
  const [estado, acao, enviando] = useActionState(acaoAusente, {} as EstadoAusencia);
  const [etapa, setEtapa] = useState<'inicial' | 'confirmando' | 'bloqueado'>('inicial');
  const confirmar = useRef<HTMLButtonElement>(null);
  const msgRef = useFocoErro<HTMLDivElement>(estado.mensagem, estado.tentativa);
  useEffect(() => { if (estado.ok) setEtapa('inicial'); }, [estado]);
  useEffect(() => { if (etapa === 'confirmando') confirmar.current?.focus(); }, [etapa]);
  const bloqueio = p.notaFechada
    ? `Não dá para marcar ${p.nome} como ausente: a nota desta prova já foi confirmada.`
    : p.temNota
      ? `Não dá para marcar ${p.nome} como ausente: já há uma nota salva nesta prova.`
      : p.digitado
        ? `Não dá para marcar ${p.nome} como ausente: já há respostas digitadas nesta prova.`
        : '';
  const rotulo = p.ausente ? `Desfazer a ausência de ${p.nome}` : `Marcar ${p.nome} como ausente`;
  return <div className="ausencia">
    {p.ausente && <p><strong>Ausente</strong></p>}
    {etapa === 'inicial' && <button type="button" aria-label={rotulo} onClick={() => setEtapa(bloqueio ? 'bloqueado' : 'confirmando')}>
      {p.ausente ? 'Desfazer' : 'Marcar como ausente'}
    </button>}
    {etapa === 'bloqueado' && <div role="alert">
      <p>{bloqueio}</p><button type="button" onClick={() => setEtapa('inicial')}>Fechar</button>
    </div>}
    {etapa === 'confirmando' && <form action={acao}>
      <input type="hidden" name="operacao" value={p.ausente ? 'desmarcar' : 'marcar'} />
      <input type="hidden" name="avaliacaoId" value={p.avaliacaoId} />
      <input type="hidden" name="alunoId" value={p.alunoId} />
      <fieldset disabled={enviando}>
        <legend>{p.ausente ? 'Desfazer ausência' : 'Confirmar ausência'}</legend>
        <p>{p.ausente
          ? <>Desfazer a ausência de <strong>{p.nome}</strong> em <strong>{p.titulo}</strong> · {p.data}?</>
          : <>Marcar <strong>{p.nome}</strong> como ausente em <strong>{p.titulo}</strong> · {p.data}?</>}</p>
        {!p.ausente && <p>O aluno não recebe nota nesta prova.</p>}
        <button ref={confirmar} type="submit">{p.ausente ? 'Confirmar desfazer' : 'Confirmar ausência'}</button>{' '}
        <button type="button" onClick={() => setEtapa('inicial')}>Cancelar</button>
      </fieldset>
    </form>}
    <div ref={msgRef} tabIndex={-1} role={estado.ok === false ? 'alert' : 'status'} aria-live="polite">
      {estado.mensagem && <p>{estado.mensagem}</p>}
    </div>
  </div>;
}
