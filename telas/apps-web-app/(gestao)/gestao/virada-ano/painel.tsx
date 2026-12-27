'use client';
import Link from 'next/link';
import { memo, useCallback, useDeferredValue, useEffect, useRef, useState } from 'react';
import { aplicar, desfazer, referencias, resultados, simular } from './acoes';
import { ajustesIniciais, faltaEscolher } from './resultados';
import styles from './virada.module.css';
import { acoes, ajustesVazios, dataNoFuso, montarEntrada, motivoTexto, numerosDoAviso, podeAplicar, turnos, type Acao, type Ajustes, type Dados, type Movimento, type Referencias, type ResultadoAplicar, type Simulacao, type Virada } from './modelo';

type Aviso = { tipo: 'status' | 'alert'; texto: string } | null;
const semAjuda = { spellCheck: false, autoCorrect: 'off', autoCapitalize: 'off', autoComplete: 'off' } as const;
const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const TAMANHO = 50;

type LinhaProps = { m: Movimento; nome: string; matricula: string; origem: string; ajuste: Ajustes['alunos'][string] | undefined; codigos: string[]; decidir: (aluno: string, acao: Acao, destino?: string) => void };
const Linha = memo(function Linha({ m, nome, matricula, origem, ajuste, codigos, decidir }: LinhaProps) {
  const acao = ajuste?.acao ?? '';
  const destino = ajuste?.destino ?? '';
  const precisaDestino = acao === 'retido' || acao === 'outra_turma';
  return <li className={m.motivo ? `${styles.aluno} ${styles.semDestino}` : styles.aluno}>
    <p className={styles.nome}><strong>{nome}</strong> <span>Matrícula {matricula}</span></p>
    <p>Turma de origem: {origem}. {!ajuste ? 'Resultado ainda não fechado. Escolha a situação.' : precisaDestino && !destino ? acao === 'retido' ? motivoTexto('retencao_exige_mesma_serie') : motivoTexto('destino_nao_informado') : m.motivo ? <>Sem destino. {motivoTexto(m.motivo)}</> : m.acao === 'saiu' ? 'Sai da escola.' : <>Vai para a turma {m.destino}.</>}</p>
    <div className={styles.campos}>
      <label>Situação<select value={acao} onChange={e => decidir(m.aluno, e.target.value as Acao, e.target.value === 'retido' || e.target.value === 'outra_turma' ? destino || undefined : undefined)}>
        <option value="" disabled>Escolha a situação</option>{Object.entries(acoes).map(([v, r]) => <option key={v} value={v}>{r}</option>)}</select></label>
      {precisaDestino && <label>Turma de destino<select value={destino} onChange={e => decidir(m.aluno, acao, e.target.value || undefined)}>
        <option value="">Escolha a turma</option>{codigos.map(c => <option key={c} value={c}>{c}</option>)}</select></label>}
    </div>
  </li>;
});

function TurmaOrigem({ nome, codigoOrigem, atual, quantos, codigos, alterarDestino, aplicarATodos }: { nome: string; codigoOrigem: string; atual?: Simulacao['turmas'][number]; quantos: number; codigos: string[]; alterarDestino: (v: { codigo: string; serie: string; turno: Simulacao['turmas'][number]['turno'] }) => void; aplicarATodos: (a: Acao, d?: string) => void }) {
  const [v, setV] = useState({ codigo: atual?.codigo ?? '', serie: atual?.serie ?? '', turno: atual?.turno ?? 'manha' });
  const [acao, setAcao] = useState<Acao>('promovido');
  const [destino, setDestino] = useState('');
  const pedeDestino = acao === 'retido' || acao === 'outra_turma';
  return <li><details><summary>{nome} · {plural(quantos, 'aluno', 'alunos')}</summary>
    <div className={styles.bloco}>
      <p>{nome}, {codigoOrigem}, {atual?.serie && !atual.conflito ? `para ${atual.serie}, ${atual.codigo}` : 'sem destino automático'}. Mude o código, a série ou o turno da turma do ano novo.</p>
      <div className={styles.campos}>
        <label>Código<input value={v.codigo} maxLength={32} onChange={e => setV({ ...v, codigo: e.target.value })} {...semAjuda} /></label>
        <label>Série<input value={v.serie} maxLength={32} onChange={e => setV({ ...v, serie: e.target.value })} {...semAjuda} /></label>
        <label>Turno<select value={v.turno} onChange={e => setV({ ...v, turno: e.target.value as typeof v.turno })}>{Object.entries(turnos).map(([k, r]) => <option key={k} value={k}>{r}</option>)}</select></label>
      </div>
      <button type="button" disabled={!v.codigo.trim() || !v.serie.trim()} onClick={() => alterarDestino({ ...v, codigo: v.codigo.trim(), serie: v.serie.trim() })}>Mudar turma de destino</button>
      <p>Ou decida de uma vez por todos os alunos desta turma.</p>
      <div className={styles.campos}>
        <label>Todos os alunos<select value={acao} onChange={e => setAcao(e.target.value as Acao)}>{Object.entries(acoes).map(([k, r]) => <option key={k} value={k}>{k === 'promovido' ? 'Seguem a proposta' : r}</option>)}</select></label>
        {pedeDestino && <label>Turma de destino<select value={destino} onChange={e => setDestino(e.target.value)}><option value="">Escolha a turma</option>{codigos.map(c => <option key={c} value={c}>{c}</option>)}</select></label>}
      </div>
      <button type="button" disabled={pedeDestino && !destino} onClick={() => aplicarATodos(acao, pedeDestino ? destino : undefined)}>Aplicar a todos desta turma</button>
    </div></details></li>;
}

function NovaTurma({ criar }: { criar: (t: { codigo: string; serie: string; turno: Simulacao['turmas'][number]['turno'] }) => void }) {
  const [v, setV] = useState({ codigo: '', serie: '', turno: 'manha' as Simulacao['turmas'][number]['turno'] });
  return <div className={styles.bloco}>
    <p>Precisa de uma turma para quem ficou retido? Crie aqui, com a mesma série de origem.</p>
    <div className={styles.campos}>
      <label>Código da turma<input value={v.codigo} maxLength={32} onChange={e => setV({ ...v, codigo: e.target.value })} {...semAjuda} /></label>
      <label>Série<input value={v.serie} maxLength={32} onChange={e => setV({ ...v, serie: e.target.value })} {...semAjuda} /></label>
      <label>Turno<select value={v.turno} onChange={e => setV({ ...v, turno: e.target.value as typeof v.turno })}>{Object.entries(turnos).map(([k, r]) => <option key={k} value={k}>{r}</option>)}</select></label>
    </div>
    <button type="button" disabled={!v.codigo.trim() || !v.serie.trim()} onClick={() => { criar({ ...v, codigo: v.codigo.trim(), serie: v.serie.trim() }); setV({ ...v, codigo: '' }); }}>Criar turma</button>
  </div>;
}

function Historico({ dados, fuso }: { dados: Dados; fuso: string }) {
  return <section aria-labelledby="hist"><h2 id="hist">Viradas desta escola</h2>
    {!dados.viradas.length && <p>Nenhuma virada aplicada ainda.</p>}
    <ul className={styles.lista}>{dados.viradas.map(v => <ItemVirada key={v.virada} v={v} escola={dados.escolaId} direcao={dados.direcao} fuso={fuso} />)}</ul></section>;
}
function ItemVirada({ v, escola, direcao, fuso }: { v: Virada; escola: string; direcao: boolean; fuso: string }) {
  const [pedido] = useState(() => crypto.randomUUID());
  const [ciente, setCiente] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);
  const trava = useRef(false);
  const alvo = useRef<HTMLParagraphElement>(null);
  async function desfazerAgora() {
    if (trava.current) return;
    trava.current = true; setOcupado(true);
    const r = await desfazer({ escola, virada: v.virada, pedido });
    setAviso(r.ok ? { tipo: 'status', texto: 'Virada desfeita.' } : { tipo: 'alert', texto: r.mensagem });
    setOcupado(false); trava.current = false;
    setTimeout(() => alvo.current?.focus());
  }
  return <li className={styles.aluno}><p><strong>{v.origem} → {v.destino}</strong> · aplicada em {dataNoFuso(v.aplicadaEm, fuso)}{v.desfeitaEm ? ` · desfeita em ${dataNoFuso(v.desfeitaEm, fuso)}` : ''}</p>
    {!v.desfeitaEm && <>
      <p>{v.turmasCriadas ?? 0} turmas criadas e {v.matriculasCriadas ?? 0} matrículas novas.</p>
      {!direcao ? <p>Só a direção pode desfazer.</p> : v.motivoSemDesfazer ? <p>Não dá mais para desfazer: {v.motivoSemDesfazer}.</p> : <>
        <label className={styles.marca}><input type="checkbox" checked={ciente} onChange={e => setCiente(e.target.checked)} /> Quero desfazer esta virada inteira</label>
        <button type="button" disabled={!ciente || ocupado} onClick={desfazerAgora}>{ocupado ? 'Desfazendo…' : 'Desfazer virada'}</button></>}
    </>}
    {aviso && <p ref={alvo} tabIndex={-1} role={aviso.tipo}>{aviso.texto}</p>}
  </li>;
}

export function Painel({ dados }: { dados: Dados }) {
  const hoje = Number(dados.hoje.slice(0, 4));
  const [origem, setOrigem] = useState(String(Number(dados.hoje.slice(5, 7)) <= 6 ? hoje - 1 : hoje));
  const [passo, setPasso] = useState<1 | 2 | 3>(1);
  const [ajustes, setAjustes] = useState<Ajustes>(ajustesVazios);
  const [sugestao, setSugestao] = useState<Ajustes>(ajustesVazios);
  const [prontas, setProntas] = useState<string[]>([]);
  const [sim, setSim] = useState<Simulacao | null>(null);
  const [refs, setRefs] = useState<Referencias | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [desatualizada, setDesatualizada] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [indisponivel, setIndisponivel] = useState(false);
  const [busca, setBusca] = useState('');
  const [soSemDestino, setSoSemDestino] = useState(false);
  const [limite, setLimite] = useState(TAMANHO);
  const [ciente, setCiente] = useState(false);
  const [pedido, setPedido] = useState('');
  const [aplicando, setAplicando] = useState(false);
  const [resultado, setResultado] = useState<{ r: ResultadoAplicar; refs: Referencias | null } | null>(null);
  const seq = useRef(0);
  const trava = useRef(false);
  const alvoAviso = useRef<HTMLParagraphElement>(null);
  const alvoPasso = useRef<HTMLHeadingElement>(null);
  const passoVisto = useRef(passo);
  const ano = Number(origem);
  const anoValido = /^\d{4}$/.test(origem) && ano >= 2000 && ano <= 2098;
  const buscaAtrasada = useDeferredValue(busca);

  useEffect(() => { if (aviso) alvoAviso.current?.focus(); }, [aviso]);
  useEffect(() => { setPedido(crypto.randomUUID()); setCiente(false); }, [sim?.versao]);
  // Só ao trocar de passo: ao abrir, tirar o foco do campo apagaria o que a pessoa já digita.
  useEffect(() => { if (passoVisto.current !== passo) { passoVisto.current = passo; alvoPasso.current?.focus(); } }, [passo]);

  const refazer = useCallback(async (aj: Ajustes): Promise<boolean> => {
    const minha = ++seq.current;
    setOcupado(true);
    const r = await simular(montarEntrada(dados.escolaId, ano, aj));
    if (minha !== seq.current) return false;
    setOcupado(false);
    if (r.ok) { setSim(r.dados); setDesatualizada(false); return true; }
    setDesatualizada(true);
    if (r.tipo === 'indisponivel') setIndisponivel(true);
    setAviso({ tipo: 'alert', texto: r.mensagem });
    return false;
  }, [dados.escolaId, ano]);

  async function iniciar() {
    if (!anoValido) return;
    setAviso(null); setAjustes(ajustesVazios()); setSim(null); setOcupado(true);
    const [primeira, r, sugestoes] = await Promise.all([simular(montarEntrada(dados.escolaId, ano, ajustesVazios())), referencias({ escola: dados.escolaId, origem: ano }), resultados({ escola: dados.escolaId, origem: ano })]);
    let s = primeira;
    const inicial = s.ok && sugestoes.ok ? ajustesIniciais(s.dados, sugestoes.dados) : ajustesVazios();
    if (s.ok && Object.values(inicial.alunos).some(a => a.destino)) s = await simular(montarEntrada(dados.escolaId, ano, inicial));
    setOcupado(false);
    if (!s.ok) { if (s.tipo === 'indisponivel') setIndisponivel(true); setAviso({ tipo: 'alert', texto: s.mensagem }); return; }
    if (!r.ok) { setAviso({ tipo: 'alert', texto: r.mensagem }); return; }
    if (!sugestoes.ok) { setAviso({ tipo: 'alert', texto: sugestoes.mensagem }); return; }
    setSugestao(inicial); setAjustes(inicial); setProntas(sugestoes.dados.prontas.map(t => t.codigo));
    setSim(s.dados); setRefs(r.dados); setDesatualizada(false); setLimite(TAMANHO); setPasso(2);
    setAviso({ tipo: 'status', texto: 'Simulação pronta. Nada foi gravado.' });
  }
  function mudar(f: (a: Ajustes) => Ajustes) { const proximo = f(ajustes); setAjustes(proximo); void refazer(proximo); }
  const decidir = useCallback((aluno: string, acao: Acao, destino?: string) => {
    setAjustes(a => { const proximo = { ...a, alunos: { ...a.alunos } }; proximo.alunos[aluno] = destino ? { acao, destino } : { acao }; void refazer(proximo); return proximo; });
  }, [refazer]);

  const pendentesResultado = sim?.movimentos.filter(m => faltaEscolher(m, ajustes)).length ?? 0;
  const semResultado = sim?.movimentos.filter(m => !sugestao.alunos[m.aluno]).length ?? 0;
  async function confirmarAplicacao() {
    if (!sim || trava.current || !ciente || !podeAplicar(sim) || pendentesResultado > 0 || desatualizada) return;
    trava.current = true; setAplicando(true); setAviso(null);
    const r = await aplicar({ entrada: montarEntrada(dados.escolaId, ano, ajustes), versao: sim.versao, pedido, confirmado: true });
    if (r.ok) { setResultado({ r: r.dados, refs }); setPasso(1); setSim(null); setAjustes(ajustesVazios()); setAviso({ tipo: 'status', texto: 'Virada aplicada.' }); }
    else if (r.tipo === 'mudou') { setPasso(2); if (await refazer(ajustes)) setAviso({ tipo: 'alert', texto: 'Os dados mudaram desde a simulação. Simulamos de novo com os seus ajustes. Confira os números e aplique.' }); }
    else setAviso({ tipo: 'alert', texto: r.mensagem });
    setAplicando(false); trava.current = false;
  }

  const nomeAluno = new Map(refs?.alunos.map(a => [a.id, a]));
  const nomeTurma = new Map(refs?.turmas.map(t => [t.id, t.nome]));
  const codigoTurma = new Map(refs?.turmas.map(t => [t.id, t.codigo]));
  const codigos = sim ? [...new Set([...prontas, ...sim.turmas.map(t => t.codigo), ...ajustes.novas.map(n => n.codigo)])].sort() : [];
  const semEscolha = (m: Movimento) => faltaEscolher(m, ajustes);
  const semDestino = sim?.movimentos.filter(m => m.motivo || semEscolha(m)) ?? [];
  const contagem = (acao: Acao) => sim?.movimentos.filter(m => !semEscolha(m) && !m.motivo && m.acao === acao).length ?? 0;
  const termo = normalizar(buscaAtrasada.trim());
  const filtrados = sim ? sim.movimentos.filter(m => (!soSemDestino || m.motivo || semEscolha(m)) && (!termo || normalizar(nomeAluno.get(m.aluno)?.nome ?? '').includes(termo))) : [];
  const origens = sim ? [...new Set(sim.movimentos.map(m => m.origem))] : [];
  const conflitos = sim?.conflitos.filter(c => c.conflito !== 'serie_conclui') ?? [];
  const concluem = sim?.conflitos.filter(c => c.conflito === 'serie_conclui') ?? [];
  const avisoNumeros = sim ? numerosDoAviso(sim) : null;
  const fuso = dados.fuso;

  return <div className={styles.tela}>
    <ol className={styles.passos} aria-label="Passos da virada">
      {['Escolher escola e anos', 'Conferir a simulação', 'Aplicar'].map((t, i) => <li key={t} aria-current={passo === i + 1 && !resultado ? 'step' : undefined}>{i + 1}. {t}</li>)}
    </ol>
    <div aria-live="polite" className={styles.vivo}>{ocupado ? 'Simulando no servidor…' : ''}</div>
    {aviso && <p ref={alvoAviso} tabIndex={-1} role={aviso.tipo} className={aviso.tipo === 'alert' ? styles.erro : styles.ok}>{aviso.texto}</p>}

    {resultado && <section aria-labelledby="res"><h2 id="res">Virada aplicada</h2>
      <p>{plural(resultado.r.turmasCriadas, 'turma criada', 'turmas criadas')}, {plural(resultado.r.matriculasCriadas, 'matrícula nova', 'matrículas novas')} e {plural(resultado.r.matriculasEncerradas, 'matrícula antiga encerrada', 'matrículas antigas encerradas')}.</p>
      <p>Provas, notas, presenças e autorizações continuam na turma antiga.</p>
      <h3>Professores sugeridos</h3>
      <p>Nada foi copiado. Confirme cada professor na Equipe da escola.</p>
      {resultado.r.lotacoesPropostas.length ? <ul className={styles.lista}>{resultado.r.lotacoesPropostas.map((l, i) => <li key={i} className={styles.aluno}>Turma {l.destino}: {resultado.refs?.professores.find(p => p.id === l.pessoa)?.nome ?? 'Professor da escola'} · {l.componente} <span>(vinha da turma {resultado.refs?.turmas.find(t => t.id === l.origem)?.nome ?? 'anterior'})</span></li>)}</ul> : <p>Nenhum professor para sugerir.</p>}
      <p><Link href={`/gestao/equipe?escola=${dados.escolaId}`}>Abrir a Equipe da escola</Link></p>
    </section>}

    {passo === 1 && <section aria-labelledby="p1"><h2 id="p1" ref={alvoPasso} tabIndex={-1}>1. Escolha a escola e os anos</h2>
      <p>Escola: <strong>{dados.escolas.find(e => e.id === dados.escolaId)?.nome}</strong>. Para outra escola, volte e consulte de novo.</p>
      <div className={styles.campos}>
        <label>Ano de origem<input value={origem} inputMode="numeric" maxLength={4} onChange={e => setOrigem(e.target.value.replace(/\D/g, ''))} aria-describedby="ano-dica" /></label>
        <p id="ano-dica">Ano de destino: <strong>{anoValido ? ano + 1 : '—'}</strong>. A matrícula nova começa em {anoValido ? `01/01/${ano + 1}` : '—'}.</p>
      </div>
      {!anoValido && <p role="alert">Informe um ano com 4 números, entre 2000 e 2098.</p>}
      <button type="button" disabled={!anoValido || ocupado || indisponivel} onClick={iniciar}>{ocupado ? 'Simulando…' : 'Simular'}</button>
      <p>Simular não grava nada.</p>
    </section>}

    {passo >= 2 && sim && refs && <>
      <section aria-labelledby="p2" hidden={passo !== 2}><h2 id="p2" ref={passo === 2 ? alvoPasso : undefined} tabIndex={-1}>2. Confira a simulação {sim.origem} → {sim.destino}</h2>
        <p>{plural(sim.resumo.alunos, 'aluno', 'alunos')}: {contagem('promovido')} passam, {contagem('retido')} ficam retidos, {contagem('outra_turma')} vão para outra turma e {contagem('saiu')} saem.</p>
        {desatualizada && <p role="alert" className={styles.erro}>A tela está desatualizada. Corrija a escolha e simule de novo.</p>}

        {(semResultado > 0 || pendentesResultado > 0) && <p role="status">{plural(semResultado, 'aluno', 'alunos')} sem resultado fechado. {pendentesResultado === 1 ? '1 aluno ainda precisa' : `${pendentesResultado} alunos ainda precisam`} de uma escolha.</p>}
        <h3>Turmas novas</h3>
        {sim.turmas.some(t => t.criar) ? <ul className={styles.lista}>{sim.turmas.filter(t => t.criar).map(t => <li key={t.codigo} className={styles.aluno}><strong>Turma {t.codigo}</strong> · série {t.serie || 'sem série'} · {turnos[t.turno]} · {plural(t.alunos.length, 'aluno', 'alunos')}</li>)}</ul> : <p>Nenhuma turma será criada ainda.</p>}

        <h3>Conflitos</h3>
        {conflitos.length ? <ul className={styles.lista}>{conflitos.map(c => <li key={`${c.codigo}-${c.conflito}`} className={styles.aluno}><strong>Turma {c.codigo}.</strong> {motivoTexto(c.conflito)}{!(sim.turmas.find(t => t.codigo === c.codigo && t.conflito === c.conflito)?.alunos.length) && ' Sem alunos: não impede aplicar.'}</li>)}</ul> : <p>Nenhum conflito.</p>}
        {concluem.length > 0 && <><h3>Turmas que concluem</h3>
        <ul className={styles.lista}>{concluem.map(c => <li key={c.codigo} className={styles.aluno}><strong>Turma {c.codigo}.</strong> {motivoTexto(c.conflito)}</li>)}</ul></>}

        <h3>Sem destino ({semDestino.length})</h3>
        {semDestino.length ? <p>Decida o destino de cada aluno abaixo. Só dá para aplicar quando ninguém estiver sem destino.</p> : <p>Todos os alunos têm destino.</p>}

        <h3>Turmas de origem</h3>
        <p>Decida por uma turma inteira.</p>
        <ul className={styles.lista}>{origens.map(o => <TurmaOrigem key={`${o}-${sim.versao}`} nome={nomeTurma.get(o) ?? 'Turma de origem'} codigoOrigem={codigoTurma.get(o) ?? '—'} quantos={sim.movimentos.filter(m => m.origem === o).length}
          atual={sim.turmas.find(t => t.origens.includes(o))} codigos={codigos}
          alterarDestino={v => mudar(a => ({ ...a, turmas: { ...a.turmas, [o]: v } }))}
          aplicarATodos={(acao, destino) => mudar(a => { const alunos = { ...a.alunos }; for (const m of sim.movimentos) if (m.origem === o) alunos[m.aluno] = acao === 'promovido' ? sugestao.alunos[m.aluno] ?? { acao } : destino ? { acao, destino } : { acao }; return { ...a, alunos }; })} />)}</ul>
        <NovaTurma criar={t => mudar(a => ({ ...a, novas: [...a.novas.filter(n => n.codigo !== t.codigo), t] }))} />

        <h3>Alunos</h3>
        <div className={styles.campos}>
          <label>Buscar por nome<input type="search" value={busca} onChange={e => { setBusca(e.target.value); setLimite(TAMANHO); }} {...semAjuda} maxLength={80} /></label>
          <label className={styles.marca}><input type="checkbox" checked={soSemDestino} onChange={e => { setSoSemDestino(e.target.checked); setLimite(TAMANHO); }} /> Só quem está sem destino</label>
        </div>
        <p role="status">{plural(filtrados.length, 'aluno encontrado', 'alunos encontrados')}.</p>
        {!filtrados.length && <p>Nenhum aluno com esse filtro.</p>}
        <ul className={styles.lista}>{filtrados.slice(0, limite).map(m => <Linha key={m.aluno} m={m} nome={nomeAluno.get(m.aluno)?.nome ?? 'Aluno sem nome na lista'} matricula={nomeAluno.get(m.aluno)?.matricula ?? '—'} origem={nomeTurma.get(m.origem) ?? 'Turma de origem'} ajuste={ajustes.alunos[m.aluno]} codigos={codigos} decidir={decidir} />)}</ul>
        {filtrados.length > limite && <button type="button" onClick={() => setLimite(l => l + TAMANHO)}>Mostrar mais {Math.min(TAMANHO, filtrados.length - limite)}</button>}

        <div className={styles.acoes}>
          <button type="button" onClick={() => setPasso(1)}>Voltar</button>
          <button type="button" disabled={!podeAplicar(sim) || pendentesResultado > 0 || ocupado || desatualizada} onClick={() => setPasso(3)}>Ir para aplicar</button>
        </div>
        {(!podeAplicar(sim) || pendentesResultado > 0) && <p>Ainda há {plural(semDestino.length, 'aluno sem destino', 'alunos sem destino')}. Resolva antes de aplicar.</p>}
      </section>

      {passo === 3 && avisoNumeros && <section aria-labelledby="p3"><h2 id="p3" ref={alvoPasso} tabIndex={-1}>3. Aplicar a virada</h2>
        <p role="note" className={styles.aviso}>Vão ser criadas {plural(avisoNumeros.turmasCriadas, 'turma', 'turmas')}, {plural(avisoNumeros.movidos, 'aluno vai', 'alunos vão')} para turma nova e {plural(avisoNumeros.saem, 'aluno sai', 'alunos saem')} da escola.</p>
        <p>As matrículas antigas terminam em 31/12/{sim.origem}, ou no dia da última aula ou prova, se houver recuperação em janeiro. As novas começam em 01/01/{sim.destino}.</p>
        <label className={styles.marca}><input type="checkbox" checked={ciente} onChange={e => setCiente(e.target.checked)} /> Conferi os números e quero aplicar</label>
        <div className={styles.acoes}>
          <button type="button" disabled={aplicando} onClick={() => setPasso(2)}>Voltar e ajustar</button>
          <button type="button" disabled={!ciente || pendentesResultado > 0 || aplicando || !pedido || desatualizada || ocupado} onClick={confirmarAplicacao}>{aplicando ? 'Aplicando…' : 'Aplicar virada'}</button>
        </div>
      </section>}
    </>}

    <Historico dados={dados} fuso={fuso} />
  </div>;
}
