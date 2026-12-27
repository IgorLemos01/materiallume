'use client';
import { enviarSemLimpar, useFocoErro } from '../../../../components/envio-formulario';
import { useActionState, useState } from 'react';
import { Carregando, Vazio } from '../../../../components/estado';
import { analisar, confirmar, type Estado } from './acoes';
import { SeletorEscopo } from '../../../../components/seletor-escopo';
import type { OpcoesEscopo } from '../../../../lib/importar/opcoes';
import styles from './tela.module.css';
import { colunasCsv, gerarModeloCsv } from '../../../../../../packages/server/src/importador';
import type { ComparacaoAusentes } from './ausentes';
import { mensagemDeLinha } from './mensagens';
export function Painel({ opcoes }: { opcoes: OpcoesEscopo }) {
  const [previaVigente, setPreviaVigente] = useState(false);
  const [versaoPrevia, setVersaoPrevia] = useState(0);
  const [estado, acao, pendente] = useActionState<Estado, FormData>(async (antes, dados) => {
    const resultado: Estado = await analisar(antes, dados).catch(() => ({ fase: 'erro', mensagem: 'Não foi possível conectar. Os arquivos continuam selecionados.' }));
    if (resultado.fase === 'previa') { setPreviaVigente(true); setVersaoPrevia(n => n + 1); }
    return resultado;
  }, { fase: 'inicio' });
  const [final, confirma, gravando] = useActionState<Estado & { versaoPrevia?: number }, FormData>(async (antes, dados) => {
    const resultado: Estado = await confirmar(antes, dados).catch(() => ({ fase: 'erro', mensagem: 'Não foi possível conectar. Confira a prévia e tente novamente.' }));
    return { ...resultado, versaoPrevia };
  }, { fase: 'inicio' });
  const erroAnalise = useFocoErro<HTMLDivElement>(estado.fase === 'erro' || estado.relatorio?.erros.length, estado);
  const erroConfirmacao = useFocoErro<HTMLDivElement>(final.mensagem, final);
  const finalAtual = final.versaoPrevia === versaoPrevia ? final : null;
  const concluido = finalAtual?.fase === 'concluido' ? finalAtual : null;
  const rel = estado.relatorio;
  return <div className={styles.painel}>
    <p>Envie os três arquivos em UTF-8, separados por ponto e vírgula (;). Confira a prévia antes de cadastrar os dados.</p>
    <nav aria-label="Modelos de planilha"><p>Baixe os modelos. Troque as duas linhas de exemplo pelos dados da escola. Os códigos de série devem conferir com series.csv.</p>{(['turmas', 'alunos'] as const).map(arquivo => <p key={arquivo}><a download={`${arquivo}.csv`} href={`data:text/csv;charset=utf-8,${encodeURIComponent(gerarModeloCsv(arquivo))}`}>Baixar modelo de {arquivo}</a></p>)}</nav>
    <form action={acao} onChange={() => setPreviaVigente(false)} onSubmit={e => { setPreviaVigente(false); enviarSemLimpar(acao)(e); }}>
      <fieldset disabled={pendente || gravando} className={styles.campos}><legend>Arquivos da escola</legend>
        <SeletorEscopo opcoes={opcoes} />
        {(['series', 'turmas', 'alunos'] as const).map(arquivo => <div key={arquivo}><label>{arquivo}.csv<input type="file" name={arquivo} accept=".csv,text/csv" required aria-describedby={`${arquivo}-formato`} /></label><small id={`${arquivo}-formato`}>Colunas: {colunasCsv(arquivo).join(', ')}. Até 250 KB.</small></div>)}
        <button type="submit">Ver prévia</button>
      </fieldset>
    </form>
    <p role="status" aria-atomic="true">{rel?.erros.length ? `A prévia encontrou ${rel.erros.length} erros. Confira a lista por arquivo e linha.` : ''}</p>
    {pendente && <Carregando>Analisando arquivos…</Carregando>}
    {estado.fase === 'erro' ? <div ref={erroAnalise} tabIndex={-1} role="alert"><h2>Confira os arquivos</h2><p>{estado.mensagem}</p></div> : rel ? <section aria-label="Prévia" aria-live="polite">
      <h2>Prévia da importação</h2><Ausentes comparacao={estado.ausentes} /><p>Escola: {opcoes.escolas.find(e => e.id === estado.origem?.escolaId)?.nome} · Ano letivo: {estado.origem?.anoLetivo}.</p>{!previaVigente && <p>Os campos mudaram. Gere uma nova prévia antes de confirmar.</p>}<p>Nenhum dado foi salvo ainda.</p>
      <p>{rel.turmas.criados} turmas válidas. {rel.alunos.criados} alunos válidos.</p>
      <p>{rel.turmas.rejeitadas} turmas e {rel.alunos.rejeitadas} alunos rejeitados.</p>
      {!rel.turmas.lidas && !rel.alunos.lidas && !rel.erros.length && <Vazio><p>Os arquivos não contêm turmas ou alunos.</p></Vazio>}
      {!!rel.erros.length && <div ref={erroAnalise} tabIndex={-1} role="alert"><h3>Erros por arquivo e linha</h3><ul>{rel.erros.map((erro, i) => <li key={i}><strong>{erro.arquivo}.csv · {erro.linha ? `linha ${erro.linha}` : 'arquivo inteiro'}</strong>: {mensagemDeLinha(erro)}</li>)}</ul><p>Corrija os arquivos e gere uma nova prévia.</p></div>}
      {rel.erros.length || !(rel.turmas.criados + rel.alunos.criados) ? <p>Corrija os arquivos antes de cadastrar.</p> : estado.origem && !concluido && <form key={versaoPrevia} action={confirma} onSubmit={enviarSemLimpar(confirma)}>
        {Object.entries(estado.origem).map(([n, v]) => <input key={n} type="hidden" name={n} value={v} />)}
        <label><input type="checkbox" name="ciente" value="sim" disabled={gravando} required /> Confirmo que os dados conferem e quero cadastrar.</label>
        <button type="submit" disabled={gravando || pendente || !previaVigente}>Confirmar importação</button>
        {finalAtual?.fase === 'erro' || finalAtual?.mensagem ? <div ref={erroConfirmacao} tabIndex={-1} role="alert"><p>{finalAtual?.mensagem}</p></div> : null}
      </form>}
      {gravando && <Carregando>Cadastrando…</Carregando>}
      {concluido?.relatorio && <section aria-label="Relatório" role="status"><h3>Importação concluída</h3><Ausentes comparacao={concluido.ausentes} /><p>Escola: {opcoes.escolas.find(e => e.id === estado.origem?.escolaId)?.nome} · Ano letivo: {estado.origem?.anoLetivo}.</p>
        {(['turmas', 'alunos'] as const).map(k => <p key={k}>{k === 'turmas' ? 'Turmas' : 'Alunos'}: {concluido.relatorio![k].criados} criados, {concluido.relatorio![k].atualizados} atualizados, {concluido.relatorio![k].inalterados} inalterados, {concluido.relatorio![k].rejeitadas} com erro.</p>)}
        <p>Repetir a importação não duplica cadastros.</p></section>}
    </section> : <Vazio><p>Selecione os arquivos para ver as contagens e os erros de preenchimento.</p></Vazio>}
  </div>;
}

function Ausentes({ comparacao }: { comparacao?: ComparacaoAusentes }) {
  return <div>
    <p>Este arquivo inclui e atualiza alunos. Ele não encerra matrícula de quem não está na lista.</p>
    {!comparacao || 'indisponivel' in comparacao
      ? <p role="status">Não foi possível consultar os alunos ativos ausentes do arquivo. Nenhuma matrícula será encerrada. Você pode continuar a importação.</p>
      : <><p>{comparacao.alunos.length} {comparacao.alunos.length === 1 ? 'aluno ativo da escola não está' : 'alunos ativos da escola não estão'} neste arquivo.</p>
        {comparacao.alunos.length > 0 && <details><summary>Ver alunos ausentes do arquivo</summary>
          <ul>{comparacao.alunos.map(aluno => <li key={aluno.id}>{aluno.nome} · Matrícula {aluno.matricula}</li>)}</ul>
        </details>}</>}
  </div>;
}
