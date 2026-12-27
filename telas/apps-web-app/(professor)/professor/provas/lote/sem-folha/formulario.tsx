'use client';
import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import { useFocoErro } from '../../../../../../components/envio-formulario';
import { digitarRespostas, type EstadoDigitacao } from './acoes';
import { CamposRespostas } from '../../../../../../components/campos-respostas';
import { campoDaQuestao, type QuestaoDigitavel } from './dominio';

type Props = {
  avaliacaoId: string; alunoId: string; nome: string; questoes: QuestaoDigitavel[]; fechada: boolean;
  /** Versão que a tela carregou; null quando o banco ainda não tem a função nova. */
  versao: string | null;
  /** Respostas já salvas, por questão, para reabrir a digitação sem apagar o que existe. */
  respostasIniciais: Record<string, string>;
  aviso?: string;
};

export function Formulario({ avaliacaoId, alunoId, nome, questoes, fechada, versao, respostasIniciais, aviso }: Props) {
  const [estado, acao, enviando] = useActionState(digitarRespostas, {} as EstadoDigitacao);
  const msgRef = useFocoErro<HTMLDivElement>(estado.mensagem, estado.tentativa);
  const formRef = useRef<HTMLFormElement>(null);
  const versaoRef = useRef<HTMLInputElement>(null);
  const [cancelouBranco, setCancelouBranco] = useState(false);
  useEffect(() => { setCancelouBranco(false); }, [estado.tentativa]);
  useEffect(() => { if (estado.versao && versaoRef.current) versaoRef.current.value = estado.versao; }, [estado.versao, estado.tentativa]);
  const valor = (q: QuestaoDigitavel) => estado.valores?.[campoDaQuestao(q.id)] ?? respostasIniciais[q.id] ?? '';
  const confirmarBranco = estado.codigo === 'branco_nao_confirmado' && !cancelouBranco;
  const podeGravar = Boolean(versao) && !fechada;

  /** O envio normal manda 0; a confirmação de branco manda a contagem exata que o banco recusou. */
  function enviar(apagar: number) {
    if (!formRef.current) return;
    const dados = new FormData(formRef.current);
    dados.set('confirmarBranco', String(apagar));
    startTransition(() => acao(dados));
  }

  return <form ref={formRef} action={acao} onSubmit={evento => { evento.preventDefault(); enviar(0); }} aria-busy={enviando}>
    <h2>Digitar as respostas de {nome}</h2>
    <p>Objetivas: A, B, C, D, E ou em branco. Escritas: o texto do aluno. Tudo é salvo de uma vez.</p>
    <input type="hidden" name="avaliacaoId" value={avaliacaoId} />
    <input type="hidden" name="alunoId" value={alunoId} />
    <input ref={versaoRef} type="hidden" name="versao" defaultValue={versao ?? ''} />
    {!versao && <p role="status">{aviso ?? 'O banco ainda não tem a conferência de respostas. Nada será gravado até a coordenação atualizar o banco.'}</p>}
    <fieldset disabled={enviando || fechada || !versao}>
      <legend>Respostas</legend>
      <CamposRespostas key={estado.tentativa ?? 'inicial'} questoes={questoes} valores={Object.fromEntries(questoes.map(q=>[q.id,valor(q)]))} />
      <button type="submit" disabled={!podeGravar}>{enviando ? 'Salvando…' : 'Salvar respostas'}</button>
    </fieldset>
    {fechada && <p role="status">A nota deste aluno já foi confirmada. As respostas não mudam mais.</p>}
    {confirmarBranco && <div className="confirmacao" role="alert" data-testid="confirmacao">
      <p><strong>{estado.apagaria ?? 0} resposta(s) já salva(s) seriam apagadas.</strong></p>
      <p>Nada foi salvo. Se confirmar, os campos vazios substituem as respostas que já estão no banco.</p>
      <button type="button" disabled={enviando} onClick={() => enviar(estado.apagaria ?? 0)}>
        {`Apagar ${estado.apagaria ?? 0} resposta${(estado.apagaria ?? 0) === 1 ? '' : 's'} e salvar`}
      </button>{' '}
      <button type="button" onClick={() => setCancelouBranco(true)}>Cancelar</button>
    </div>}
    <div ref={msgRef} tabIndex={-1} role={estado.ok === false ? 'alert' : 'status'}>
      {estado.mensagem && <p>{estado.mensagem}</p>}
      {estado.codigo === 'conflito' && estado.conflito && estado.conflito.length > 0 && <ul>
        {estado.conflito.map(d => <li key={d.numero}>
          Questão {d.numero}: você enviou {descrever(d.enviado)}; no banco está {descrever(d.atual)}.
        </li>)}
      </ul>}
      {estado.codigo === 'conflito' && <button type="button" onClick={() => window.location.reload()}>Recarregar as respostas</button>}
      {estado.ok && <p><a href="/professor/provas">Abrir a revisão para salvar e confirmar a nota</a></p>}
    </div>
  </form>;
}

function descrever(valor: string) {
  return valor === '' ? 'em branco' : `“${valor}”`;
}
