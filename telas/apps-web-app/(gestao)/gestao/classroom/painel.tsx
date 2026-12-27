'use client';
import { enviarSemLimpar, useFocoErro } from '../../../../components/envio-formulario';
import { useActionState, useState } from 'react';
import { executar, type Estado } from './acoes';
import { SeletorEscopo } from '../../../../components/seletor-escopo';
import type { OpcoesEscopo } from '../../../../lib/importar/opcoes';
import styles from './tela.module.css';

type Curso = { id: string; nome: string };

export function Painel({ configurado, cursos, demonstracao, opcoes }: {
  opcoes: OpcoesEscopo;
  configurado: boolean;
  cursos: readonly Curso[];
  demonstracao: boolean;
}) {
  // Envio antes de a página terminar de carregar (aparelho lento): o servidor responde direto, sem passar pelo onSubmit.
  const [direto, acaoDireta] = useActionState<Estado, FormData>(executar, { fase: 'inicio' });
  const [previaVigente, setPreviaVigente] = useState(direto.fase === 'previa');
  const [estado, acao, pendente] = useActionState<Estado, FormData>(async (antes, dados) => {
    const resultado: Estado = await executar(antes, dados).catch(() => ({ fase: 'erro', mensagem: 'Não foi possível conectar. Seus dados continuam no formulário.' }));
    if (dados.get('etapa') !== 'confirmar') setPreviaVigente(resultado.fase === 'previa');
    return dados.get('etapa') === 'confirmar' && resultado.fase === 'erro' ? { ...antes, ...resultado } : resultado;
  }, direto);

  const erroRef = useFocoErro(estado.mensagem, estado);

  if (!configurado) {
    return <section className={styles.painel} aria-label="Importação de turma">
      <form>
        <fieldset disabled className={styles.campos}>
          <legend>1. Escolha a turma</legend>
          <label>Curso<select name="cursoId" aria-describedby="oauth-pendente"><option>Google Classroom não conectado</option></select></label>
          <label>Série<input name="serie" /></label>
          <label>Turno<select name="turno"><option>Selecione o turno</option></select></label>
          <button type="submit" disabled>Confirmar importação</button>
        </fieldset>
      </form>
      <p id="oauth-pendente" className={styles.aviso}>A conexão com o Google ainda não foi configurada. O botão fica desabilitado até a escola concluir o OAuth.</p>
    </section>;
  }

  const relatorio = estado.fase === 'concluido' ? estado.relatorio : undefined;

  return <section className={styles.painel} aria-label="Importação de turma" aria-busy={pendente}>
    {relatorio && <section className={styles.previa} aria-labelledby="titulo-relatorio">
      <h2 id="titulo-relatorio">Importação concluída</h2>
      <p role="status">Curso: {cursos.find(c => c.id === estado.entrada?.cursoId)?.nome}. Escola: {opcoes.escolas.find(e => e.id === estado.escopo?.escolaId)?.nome}. {relatorio.criados} criados, {relatorio.atualizados} atualizados, {relatorio.inalterados} inalterados.</p>
      {relatorio.truncado && <p role="alert" className={styles.aviso}>Turma cortada: a lista de alunos veio incompleta. Importe de novo depois para completar.</p>}
      {relatorio.erros.length > 0 && <><h3>Cadastros rejeitados</h3><ul>{relatorio.erros.map((erro, i) => <li key={`${erro}-${i}`}>{erro}</li>)}</ul></>}
      {demonstracao && <p>Modo de teste: dados fictícios, sem gravação no banco.</p>}
    </section>}
    {demonstracao && <p className={styles.aviso}>Modo de demonstração: turmas fictícias, disponíveis somente em teste.</p>}
    <form action={acaoDireta} onChange={() => setPreviaVigente(false)} onSubmit={e => { setPreviaVigente(false); enviarSemLimpar(acao)(e); }}>
      <fieldset disabled={pendente} className={styles.campos}>
        <legend>1. Escolha a turma</legend>
        <SeletorEscopo opcoes={opcoes} valor={estado.escopo} />
        <label>Curso<select name="cursoId" disabled={pendente} required defaultValue=""><option value="" disabled>Selecione um curso</option>{cursos.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label>Série<input name="serie" disabled={pendente} required maxLength={80} placeholder="Ex.: 6º ano" spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off" /></label>
        <label>Turno<select name="turno" disabled={pendente} required defaultValue=""><option value="" disabled>Selecione o turno</option><option value="manha">Manhã</option><option value="tarde">Tarde</option><option value="integral">Integral</option><option value="noite">Noite</option></select></label>
        <button type="submit">Ver prévia</button>
      </fieldset>
    </form>
    <div role="status" aria-live="polite">{pendente ? 'Consultando turma…' : null}</div>
    {estado.mensagem && <p ref={erroRef} tabIndex={-1} role="alert" className={styles.aviso}>{estado.mensagem}</p>}
    {!relatorio && estado.previa && <section className={styles.previa} aria-labelledby="titulo-previa">
      <h2 id="titulo-previa">2. Confira a prévia</h2><p>Curso: {cursos.find(c => c.id === estado.entrada?.cursoId)?.nome} · Escola: {opcoes.escolas.find(e => e.id === estado.escopo?.escolaId)?.nome}.</p>{!previaVigente && <p>Os campos mudaram. Gere uma nova prévia antes de confirmar.</p>}
      <p>{estado.entrada?.serie} · {estado.entrada?.turno === 'manha' ? 'Manhã' : estado.entrada?.turno}</p>
      {estado.previa.truncado && <p role="alert" className={styles.aviso}>Prévia incompleta. A consulta foi interrompida antes de carregar toda a turma. Há alunos que não aparecem nesta prévia.</p>}
      <p>{estado.previa.total} alunos {estado.previa.truncado ? 'carregados' : 'no curso'}. {estado.previa.aceitos} aceitos. {estado.previa.rejeitados.length} rejeitados.</p>
      {estado.previa.total === 0 && <p>Esta turma ainda não tem alunos. Escolha outro curso ou tente mais tarde.</p>}
      {estado.previa.rejeitados.length > 0 && <><h3>Cadastros rejeitados</h3><ul>{estado.previa.rejeitados.map((erro, i) => <li key={`${erro}-${i}`}>{erro}</li>)}</ul></>}
      {estado.previa.aceitos > 0 && <form action={acaoDireta} onSubmit={enviarSemLimpar(acao)}>
        <input type="hidden" name="cursoId" value={estado.entrada?.cursoId} />
        <input type="hidden" name="serie" value={estado.entrada?.serie} />
        <input type="hidden" name="turno" value={estado.entrada?.turno} />
        <input type="hidden" name="escolaId" value={estado.escopo?.escolaId} />
        <input type="hidden" name="anoLetivo" value={estado.escopo?.anoLetivo} />
        <input type="hidden" name="etapa" value="confirmar" />
        {estado.previa.truncado && <label><input type="checkbox" name="cienteTruncamento" value="sim" disabled={pendente} required /> Estou ciente de que a prévia está incompleta.</label>}
        <button disabled={pendente || !previaVigente}>Confirmar importação</button>
      </form>}
    </section>}
  </section>;
}
