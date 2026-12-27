'use client';
import { useActionState, useEffect, useState } from 'react';
import { enviarSemLimpar, useFocoErro } from '../../../../components/envio-formulario';
import { salvar } from './acoes';
import { motivos, formatarData, situacao, type Matricula, type Estado } from './modelo';
import styles from './tela.module.css';
export function Linha({ aluno: m, turma, turmaId, pedido }: { aluno: Matricula; turma: string; turmaId: string; pedido: string }) {
  const [data, setData] = useState(formatarData(m.hoje));
  const [confirmado, setConfirmado] = useState(false);
  const [estado, acao, pendente] = useActionState<Estado, FormData>(salvar, { mensagem: '' });
  const erro = useFocoErro<HTMLParagraphElement>(estado.mensagem && !estado.sucesso, estado);
  const reabrir = !!m.ate;
  useEffect(() => { setConfirmado(false); }, [m.ate]);
  return <article className={styles.aluno}>
    <h2>{m.nome}</h2><p>Matrícula {m.matricula} · {situacao(m)}</p>
    <p>Início: {formatarData(m.desde)}{m.ate && <> · Saída: {formatarData(m.ate)} · {m.motivo && motivos[m.motivo]}</>}</p>
    {m.situacao === 'ativa' && <details key={m.ate ?? 'ativa'}><summary>{reabrir ? 'Reabrir matrícula' : 'Encerrar matrícula'}</summary>
      <form method="post" onSubmit={enviarSemLimpar(acao)}>
        <input type="hidden" name="id" value={m.id} /><input type="hidden" name="turma" value={turmaId} />
        <input type="hidden" name="pedido" value={pedido} /><input type="hidden" name="acao" value={reabrir ? 'reabrir' : 'encerrar'} />
        <fieldset disabled={pendente}><legend>{reabrir ? 'Corrigir encerramento' : 'Dados do encerramento'}</legend>
          {reabrir ? <><input type="hidden" name="fim" value={m.ate!} /><p>A reabertura desfaz o encerramento de {formatarData(m.ate!)}. O histórico é preservado.</p></> : <>
            <label>Data de encerramento (DD/MM/AAAA)<input name="data" value={data} onChange={e => { setData(e.target.value); setConfirmado(false); }} inputMode="numeric" maxLength={10} required pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}" spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off" /></label>
            <label>Motivo<select name="motivo" required defaultValue="" onChange={() => setConfirmado(false)}><option value="" disabled>Selecione o motivo</option>{Object.entries(motivos).map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></label>
            <p>A data vale desde o início desse dia. Data futura só vale a partir do dia escolhido. Nada será apagado.</p>
          </>}
          <label className={styles.confirmacao}><input type="checkbox" name="confirmado" value="sim" required checked={confirmado} onChange={e => setConfirmado(e.target.checked)} />
            Confirmo {reabrir ? 'reabrir' : 'encerrar'} a matrícula de {m.nome}, turma {turma}, em {reabrir ? formatarData(m.hoje) : data}.
          </label>
          <button type="submit">{pendente ? 'Salvando…' : reabrir ? 'Confirmar reabertura' : 'Confirmar encerramento'}</button>
        </fieldset>
      </form>
    </details>}
    <p ref={erro} tabIndex={-1} role={estado.mensagem && !estado.sucesso ? 'alert' : 'status'}>{estado.mensagem}</p>
  </article>;
}
