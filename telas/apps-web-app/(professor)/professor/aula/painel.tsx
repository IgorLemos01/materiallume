'use client';
import { alvoInicial } from '../../../../lib/formularios/alvo';
import { enviarSemLimpar, useFocoErro } from '../../../../components/envio-formulario';
import { useActionState, useEffect, useState, useTransition } from 'react';
import { abrirAula, alunosDaTurma, atualizarAula, encerrarAula, exibirEtapaAcao, marcarEtapaFeita, marcarPresenteSemMesa, renovarSenha } from './acoes';
import type { AlunoDaTurma, AulaVista, Retorno, TurmaDoProfessor } from './dominio';
import { ConferirAusentes, Mesas } from './mesas';
import { PlanoDaAulaVista, EscolherPlano } from './plano';
import css from './aula.module.css';
import { AtividadeDaTurma } from './atividade';
import { EstadoDoQuadro, useQuadroProfessor } from './quadro';
import { consultasDaTela } from '../../../../lib/sala/consulta';

const acaoDaAula = (acao: (antes: Retorno, dados: FormData) => Promise<Retorno>) =>
  (antes: Retorno, dados: FormData) => acao(antes, dados).catch(() => ({ erro: 'Não foi possível conectar. Seus dados continuam na tela.' } as Retorno));

const hora = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)).replace(',', '');

export function Painel({ turmas, aulaInicial, turmaInicial }: { turmas: TurmaDoProfessor[]; aulaInicial: AulaVista | null; turmaInicial?: string }) {
  const [aviso, setAviso] = useState('');
  const [vista, setVista] = useState<Retorno>({ aula: aulaInicial });
  const [, comecar] = useTransition();
  const [abertura, abrir, abrindo] = useActionState(acaoDaAula(abrirAula), { aula: aulaInicial });
  const [renovacao, renovar, renovando] = useActionState(acaoDaAula(renovarSenha), {});
  const [fim, encerrar, encerrando] = useActionState(acaoDaAula(encerrarAula), {});
  const [marcacao, marcar, marcando] = useActionState(acaoDaAula(marcarPresenteSemMesa), {});
  const [etapa, marcarEtapa, marcandoEtapa] = useActionState(acaoDaAula(marcarEtapaFeita), {});
  const [exibicao, exibir, exibindo] = useActionState(acaoDaAula(exibirEtapaAcao), {});

  const [erroAcao, setErroAcao] = useState<Retorno>();
  function receber(resultado: Retorno) {
    setErroAcao(resultado.erro ? resultado : undefined);
    // Uma falha sem vista nova não desmonta os editores da aula. Senha só na resposta que a gerou.
    setVista(antes => ({ ...resultado, aula: resultado.aula === undefined ? antes.aula : resultado.aula }));
  }
  useEffect(() => { if (abertura.senha || abertura.erro) receber(abertura); }, [abertura]);
  useEffect(() => { if (renovacao.senha || renovacao.erro) receber(renovacao); }, [renovacao]);
  useEffect(() => {
    if (fim.aula === null) setAviso(`Aula encerrada para ${turmas.find(t => t.id === vista.aula?.turmaId)?.nome ?? 'a turma selecionada'}.`);
    if (fim.aula === null || fim.erro) receber(fim);
  }, [fim]);
  useEffect(() => { if (marcacao.aula !== undefined || marcacao.erro) receber(marcacao); }, [marcacao]);
  useEffect(() => { if (etapa.aula !== undefined || etapa.erro) receber(etapa); }, [etapa]);
  useEffect(() => { if (exibicao.aula !== undefined || exibicao.erro) receber(exibicao); }, [exibicao]);

  // Consultas em segundo plano não devem roubar o foco enquanto o professor edita.
  const erroRef = useFocoErro(erroAcao?.erro, erroAcao);
  // A releitura de 5 s não apaga o erro da última ação: ele fica até a próxima ação.
  const erro = erroAcao?.erro ?? vista.erro;
  const aula = vista.aula ?? null;
  const emAula = aula !== null;
  const quadro = useQuadroProfessor(aula?.aulaId);
  useEffect(() => {
    if (!emAula) return;
    return consultasDaTela(5000, (vigente) => new Promise<boolean>((fim) => comecar(async () => {
      let ok = false;
      try {
        const r = await atualizarAula();
        if (!vigente()) return;
        setVista((v) => ({ ...v, aula: r.aula === undefined ? v.aula : r.aula, erro: r.erro }));
        ok = !r.erro;
      } finally { fim(ok); }
    })));
  }, [emAula]);

  const [turmaEscolhida, setTurmaEscolhida] = useState(alvoInicial(turmas, turmaInicial));
  const turma = turmas.find((t) => t.id === aula?.turmaId);
  const [alunos, setAlunos] = useState<AlunoDaTurma[]>([]);
  const [carregandoAlunos, setCarregandoAlunos] = useState(true);
  const [erroAlunos, setErroAlunos] = useState<string>();
  const [conferindo, setConferindo] = useState(false);
  const turmaDaAula = aula?.turmaId;
  useEffect(() => {
    if (!turmaDaAula) { setAlunos([]); setConferindo(false); return; }
    setCarregandoAlunos(true);
    setAlunos([]);
    setErroAlunos(undefined);
    let vivo = true;
    alunosDaTurma(turmaDaAula).then((r) => { if (vivo) { setAlunos(r.alunos); setErroAlunos(r.erro); setCarregandoAlunos(false); } });
    return () => { vivo = false; };
  }, [turmaDaAula]);
  const comMesa = new Set(aula?.aparelhos.flatMap((a) => a.alunoIds) ?? []);
  const presenteSemMesa = new Set(aula?.presentesSemMesa ?? []);
  const semMesa = alunos.filter((a) => !comMesa.has(a.id) && !presenteSemMesa.has(a.id));

  if (!aula) {
    return (
      <section className={css.cartao} aria-labelledby="abrir">
        <h2 id="abrir">Abrir aula</h2>{aviso && <p role="status">{aviso}</p>}
        {turmas.length === 0 ? <p>Você não tem turma com lotação vigente.</p> : (
          <form action={abrir} onSubmit={enviarSemLimpar(abrir)}>
            <label htmlFor="turma">Turma</label>{' '}
            <select id="turma" name="turmaId" required value={turmaEscolhida} onChange={(e) => setTurmaEscolhida(e.target.value)}><option value="" disabled>Selecione a turma</option>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select>
            <EscolherPlano turmaId={turmaEscolhida} />
            <div className={css.acoes}><button type="submit" disabled={abrindo}>{abrindo ? 'Abrindo…' : 'Abrir aula'}</button></div>
          </form>
        )}
        {erro && <p ref={erroRef} tabIndex={-1} role="alert" className={css.erro}>{erro}</p>}
      </section>
    );
  }

  return (
    <>
      <section className={css.cartao} aria-labelledby="senha-titulo">
        <h2 id="senha-titulo">Aula aberta{turma ? ` · ${turma.nome}` : ''}</h2>
        {vista.senha ? (
          <>
            <p>Senha da turma. Passe aos alunos:</p>
            <p className={css.senha} aria-label={`Senha: ${vista.senha.split('').join(' ')}`} data-testid="senha">{vista.senha}</p>
          </>
        ) : <p>Por segurança, a senha só aparece quando é criada. Gere uma nova se precisar.</p>}
        <p>Vale até {hora(aula.expiraEm)}.</p>
        {erro && <p ref={erroRef} tabIndex={-1} role="alert" className={css.erro}>{erro}</p>}
        <div className={css.acoes}>
          <form action={renovar}>
            <input type="hidden" name="aulaId" value={aula.aulaId} /><input type="hidden" name="escolaId" value={turma?.escolaId ?? ''} />
            <button type="submit" className="secundario" disabled={renovando}>{renovando ? 'Gerando…' : 'Nova senha'}</button>
          </form>
          {semMesa.length > 0 && !conferindo
            ? <button type="button" disabled={carregandoAlunos} onClick={() => setConferindo(true)}>Encerrar aula</button>
            : !conferindo && (
              <form action={encerrar}>
                <input type="hidden" name="aulaId" value={aula.aulaId} /><input type="hidden" name="escolaId" value={turma?.escolaId ?? ''} />
                <button type="submit" disabled={encerrando || carregandoAlunos}>{encerrando ? 'Encerrando…' : 'Encerrar aula'}</button>
              </form>
            )}
        </div>
        {conferindo && (
          <ConferirAusentes semMesa={semMesa} encerrando={encerrando} cancelar={() => setConferindo(false)}
            marcar={marcar} marcando={marcando} aulaId={aula.aulaId} escolaId={turma?.escolaId ?? ''}>
            <form action={encerrar}>
              <input type="hidden" name="aulaId" value={aula.aulaId} /><input type="hidden" name="escolaId" value={turma?.escolaId ?? ''} />
              <button type="submit" disabled={encerrando || carregandoAlunos}>{encerrando ? 'Encerrando…' : 'Encerrar mesmo assim'}</button>
            </form>
          </ConferirAusentes>
        )}
      </section>
      <PlanoDaAulaVista aula={aula} escolaId={turma?.escolaId ?? ''} marcar={marcarEtapa} marcando={marcandoEtapa} exibir={exibir} exibindo={exibindo} />
      <AtividadeDaTurma key={aula.aulaId} aula={aula} />
      <Mesas quadro={quadro} aula={aula} escolaId={turma?.escolaId ?? ''} alunos={alunos} erroAlunos={erroAlunos}
        aoMudar={(r) => setVista((v) => ({ ...v, aula: r.aula === undefined ? v.aula : r.aula, erro: r.erro }))} />
      <section className={css.cartao} aria-labelledby="entraram">
        <h2 id="entraram">Quem entrou</h2>
        <div role="status" aria-live="polite">
          {aula.aparelhos.length === 0 ? <p>Ninguém entrou ainda.</p> : (
            <ul className={css.lista}>
              {aula.aparelhos.map((a) => (
                <li key={a.id}>{a.mesa ? `Mesa ${a.mesa}` : 'Aparelho'} · liberada{a.alunos ? ` · ${a.alunos} aluno${a.alunos > 1 ? 's' : ''}` : ''}</li>
              ))}
            </ul>
          )}
        </div>
        <p>Atualiza sozinho a cada poucos segundos.</p>
      </section>
      <section className={css.cartao} aria-labelledby="quadro-titulo">
        <h2 id="quadro-titulo">Quadro</h2>
        <EstadoDoQuadro quadro={quadro} mesaDe={(id) => { const m = aula.aparelhos.find((a) => a.id === id)?.mesa; return m ? `Mesa ${m}` : 'Aparelho'; }} />
        <p>Use “Chamar ao quadro” na lista de mesas. Só uma mesa por vez.</p>
      </section>
    </>
  );
}
