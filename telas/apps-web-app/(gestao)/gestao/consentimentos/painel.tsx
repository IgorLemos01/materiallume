'use client';
import { enviarSemLimpar } from '../../../../components/envio-formulario';
import { useActionState, useEffect, useRef, useState } from 'react';
import { PedidoFamilia } from './familia';
import { salvar } from './acoes';
import { finalidades, rotulos, situacao, ultimo, type Aluno, type Estado, type Registro } from './modelo';
import s from './tela.module.css';
const salvarSemPerderDados = (antes: Estado, dados: FormData) => salvar(antes, dados).catch(() => ({ mensagem: 'Não foi possível salvar. Seus dados continuam no formulário.' } as Estado));
const inicial: Estado = { mensagem: '' };
const privacidade = { spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off', autoComplete: 'off' } as const;
function Mensagem({ estado }: { estado: Estado }) {
  const mensagem = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (estado.mensagem && !estado.sucesso) mensagem.current?.focus();
  }, [estado]);
  if (estado.sucesso) return null;
  return <p ref={mensagem} tabIndex={-1} role="alert">
    {estado.mensagem}
  </p>;
}
function Registrar({ alunoId, alunoNome, pedidoId, aoSalvar }: { alunoId: string; alunoNome: string; pedidoId: string; aoSalvar: (mensagem: string) => void }) {
  const [estado, acao, pendente] = useActionState(async (antes: Estado, dados: FormData) => {
    const resultado = await salvarSemPerderDados(antes, dados);
    if (resultado.sucesso) aoSalvar(`${resultado.mensagem} Aluno: ${alunoNome}.`);
    return resultado;
  }, inicial);
  const [responsavel, setResponsavel] = useState('');
  const [data, setData] = useState('');
  const [versao, setVersao] = useState('');
  const [autorizadas, setAutorizadas] = useState<string[]>([]);
  return <form action={acao} onSubmit={enviarSemLimpar(acao)} className={s.formulario}>
    <input type="hidden" name="acao" value="registrar" /><input type="hidden" name="alunoId" value={alunoId} /><input type="hidden" name="id" value={pedidoId} />
    <fieldset disabled={pendente || estado.sucesso}><legend>Dados do termo assinado</legend>
      <label>Responsável que autorizou<input name="responsavel" value={responsavel} onChange={e => setResponsavel(e.target.value)} required maxLength={200} {...privacidade} /></label>
      <label>Data da autorização (DD/MM/AAAA)<input name="data" value={data} onChange={e => setData(e.target.value)} required placeholder="DD/MM/AAAA" inputMode="numeric" pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}" {...privacidade} /></label>
      <label>Versão do termo<input name="versaoTermo" value={versao} onChange={e => setVersao(e.target.value)} required maxLength={40} {...privacidade} /></label>
      <fieldset><legend>Finalidades autorizadas</legend>{finalidades.map(f => <label className={s.opcao} key={f}><input type="checkbox" name="finalidades" value={f} checked={autorizadas.includes(f)} onChange={e => setAutorizadas(antes => e.target.checked ? [...antes, f] : antes.filter(valor => valor !== f))} />{rotulos[f]}</label>)}</fieldset>
      <p>Marque apenas as finalidades autorizadas no termo. A data não pode ser futura.</p>
      <button type="submit">{pendente ? 'Registrando…' : 'Registrar consentimento'}</button>
    </fieldset>
    <Mensagem estado={estado} />
  </form>;
}
function Revogar({ registro, alunoId, alunoNome, aoRevogar }: { registro: Registro; alunoId: string; alunoNome: string; aoRevogar: (mensagem: string) => void }) {
  const [estado, acao, pendente] = useActionState(async (antes: Estado, dados: FormData) => {
    const resultado = await salvarSemPerderDados(antes, dados);
    if (resultado.sucesso) aoRevogar(`${resultado.mensagem} Aluno: ${alunoNome}.`);
    return resultado;
  }, inicial);
  return <details className={s.revogar}><summary>Revogar termo {registro.versaoTermo}</summary>
    <p>Este termo autoriza: {registro.finalidades.map(f => rotulos[f]).join(', ')}.</p>
    <p>A revogação tem efeito imediato. Sem autorização vigente para uso pedagógico, o aluno sai das provas digitais e dos indicadores. Sem autorização de IA com pseudônimo, sai da IA. A gravação também é bloqueada se essa finalidade for revogada. O histórico é preservado.</p>
    <form action={acao} onSubmit={enviarSemLimpar(acao)}><input type="hidden" name="acao" value="revogar" /><input type="hidden" name="alunoId" value={alunoId} /><input type="hidden" name="id" value={registro.id} />
      <fieldset disabled={pendente || estado.sucesso}><legend>Confirmar revogação</legend>
        <label className={s.opcao}><input type="checkbox" name="confirmado" value="sim" required />Confirmo a revogação deste termo e entendi o efeito imediato.</label>
        <button type="submit">{pendente ? 'Revogando…' : 'Confirmar revogação'}</button>
      </fieldset><Mensagem estado={estado} />
    </form>
  </details>;
}
export function Painel({ alunos, pedidos, pedidoFamilia }: { pedidoFamilia: boolean; alunos: Aluno[]; pedidos: Record<string, string> }) {
  const [aviso, setAviso] = useState('');
  const [semConsentimento, filtrar] = useState(false);
  const visiveis = alunos.filter(a => !semConsentimento || finalidades.some(f => situacao(a.historico, f) !== 'Vigente'));
  return <section className={s.painel} aria-label="Situação dos consentimentos">
    <label className={s.opcao}><input type="checkbox" checked={semConsentimento} onChange={e => filtrar(e.target.checked)} />Sem consentimento</label>
    <p role="status">{aviso}</p>
    <p>O filtro mostra quem está sem autorização vigente em pelo menos uma finalidade.</p>
    <p role="status">{visiveis.length === 1 ? '1 aluno nesta lista.' : `${visiveis.length} alunos nesta lista.`}</p>
    {!visiveis.length && <p>{alunos.length ? 'Nenhum aluno corresponde ao filtro.' : 'Esta turma não tem alunos com matrícula ativa.'}</p>}
    {visiveis.map(a => {
      const registros = [...new Map(finalidades.map(f => ultimo(a.historico, f)).filter((c): c is Registro => !!c && !c.revogadoEm).map(c => [c.id, c])).values()];
      return <article className={s.aluno} key={a.id}><h2>{a.nome}</h2><p>Matrícula: {a.matricula}</p>
        <dl>{finalidades.map(f => <div key={f}><dt>{rotulos[f]}</dt><dd>{situacao(a.historico, f)}</dd></div>)}</dl>
        <details><summary>Registrar autorização</summary><Registrar aoSalvar={setAviso} alunoNome={a.nome} alunoId={a.id} pedidoId={pedidos[a.id]!} /></details>
        {registros.map(c => <Revogar alunoNome={a.nome} aoRevogar={setAviso} key={c.id} registro={c} alunoId={a.id} />)}
        {pedidoFamilia && <details><summary>Pedido da família</summary><PedidoFamilia alunoId={a.id} alunoNome={a.nome} /></details>}
        {!!a.historico.length && <details><summary>Histórico dos termos</summary><ul>{a.historico.map(c => <li key={c.id}>Termo {c.versaoTermo} · {new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(c.concedidoEm))} · {c.finalidades.map(f => rotulos[f]).join(', ')}{c.revogadoEm && ` · Revogado em ${new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(c.revogadoEm))}`}</li>)}</ul></details>}
      </article>;
    })}
  </section>;
}
