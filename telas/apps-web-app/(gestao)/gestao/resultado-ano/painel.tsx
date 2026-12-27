'use client';
import { useEffect, useRef, useState } from 'react';
import { Carregando, Erro, SemPermissao, Vazio } from '../../../../components/estado';
import { GrupoResultado } from './grupo';
import styles from './resultado.module.css';
import { carregarResultadoDoAno, conferirAluno, conferirMateria, confirmar, desfazer, encerrar } from './acoes';
import { dataBr, dataPura, FRASE_AVISO, motivoValido, nota, ROTULO_MATERIA } from './dominio';

type Dados = Awaited<ReturnType<typeof carregarResultadoDoAno>>;
type Ok = Extract<Dados, { turmas: unknown }>;
type Aluno = Ok['grupos'][number]['alunos'][number];
type Detalhe = Awaited<ReturnType<typeof conferirAluno>>;
type Rodar = (chave: string, f: () => Promise<{ erro?: string; ok?: true }>) => Promise<boolean>;

export function Painel() {
  const [d, setD] = useState<Dados | null>(null);
  const [filtro, setFiltro] = useState<{ ano?: number; turmaId?: string }>({});
  const [n, setN] = useState(0);
  const [msg, setMsg] = useState('');
  const [carregando, setCarregando] = useState(true);
  useEffect(() => {
    let ativo = true; setCarregando(true);
    void carregarResultadoDoAno(filtro).catch(() => ({ erro: 'Não foi possível conectar. Tente novamente.' })).then(r => { if (ativo) { setD(r); setCarregando(false); } });
    return () => { ativo = false; };
  }, [filtro, n]);
  if (!d) return <Carregando>Carregando…</Carregando>;
  if ('semPermissao' in d) return <SemPermissao faltaMfa><h2>Sem permissão</h2><p>Entre como direção ou coordenação e confirme o segundo fator.</p></SemPermissao>;
  if ('erro' in d) return <Erro tentarNovamente={<button type="button" onClick={() => setN(x => x + 1)}>Tentar de novo</button>}><p>{d.erro}</p></Erro>;
  if ('vazio' in d) return <Vazio><h2>Sem turmas</h2><p>A escola ainda não tem turmas cadastradas.</p></Vazio>;
  return <>
    <div className={styles.filtros}>
      <div><label htmlFor="ano-letivo">Ano letivo</label>
        <select id="ano-letivo" value={filtro.ano ?? d.ano} onChange={e => { setMsg(''); setFiltro({ ano: Number(e.target.value) }); }}>{d.anos.map(a => <option key={a} value={a}>{a}</option>)}</select></div>
      <div><label htmlFor="turma">Turma</label>
        <select id="turma" value={filtro.turmaId ?? d.turmaId} disabled={carregando && filtro.ano !== undefined && filtro.ano !== d.ano} onChange={e => { setMsg(''); setFiltro({ ano: d.ano, turmaId: e.target.value }); }}><option value="todas">Toda a escola</option>{d.opcoesTurma.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></div>
    </div>
    <div role="status" aria-live="polite">{carregando ? 'Carregando…' : msg}</div>
    {!carregando && <Conteudo key={`${d.ano}|${d.turmaId}|${n}`} d={d} recarregar={() => { setMsg('Feito.'); setN(x => x + 1); }} />}
  </>;
}

function Conteudo({ d, recarregar }: { d: Ok; recarregar: () => void }) {
  const [msg, setMsg] = useState('');
  const pedidos = useRef(new Map<string, string>());
  const pedido = (chave: string) => { if (!pedidos.current.has(chave)) pedidos.current.set(chave, crypto.randomUUID()); return pedidos.current.get(chave)!; };
  const nomes = new Map(d.turmas.flatMap(t => t.ano.itens.map(a => [a.alunoId, a.nome] as const)));
  const turmaNome = new Map(d.turmas.map(t => [t.id, t.nome]));
  const [ocupado, setOcupado] = useState('');
  const trava = useRef(false);
  const rodar: Rodar = async (chave, f) => {
    if (trava.current) return false;
    trava.current = true; setOcupado(chave); setMsg('');
    const r = await f().catch(() => ({ erro: 'Não foi possível conectar. Tente novamente.' }));
    if (r.erro) { setMsg(r.erro); setOcupado(''); trava.current = false; return false; }
    recarregar(); return true;
  };
  return <>
    <p>Média exigida pela escola: <strong>{d.mediaExigida === null ? 'ainda não definida' : nota(d.mediaExigida)}</strong>.</p>
    {!d.direcao && <p role="note">Você vê os resultados e encerra as matérias. Só a direção confirma ou desfaz a reprovação.</p>}
    {ocupado && <p role="status">Salvando…</p>}
    {msg && <p role="alert">{msg}</p>}
    <section aria-labelledby="tit-enc"><h2 id="tit-enc">Encerrar notas da matéria</h2>
      {d.turmas.every(t => !t.abertas.length) ? <p>Nenhuma matéria aberta.</p> : <ul className={styles.materias}>{d.turmas.flatMap(t => t.abertas.map(m => {
        return <li key={`${t.id}|${m}`}><Encerramento turmaId={t.id} turma={t.nome} materia={m} ocupado={!!ocupado} pedido={pedido} rodar={rodar} /></li>;
      }))}</ul>}
    </section>
    {!d.grupos.length && <Vazio><h2>Sem alunos</h2><p>Não há alunos nas turmas deste ano.</p></Vazio>}
    {d.grupos.map(g => <GrupoResultado key={g.grupo} g={{ ...g, quantidade: g.alunos.length }}>
      {g.grupo === 'rever' && <p role="alert">A nota mudou e a reprovação confirmada já não tem proposta. Reveja cada caso.</p>}
      <ul className={styles.alunos}>{g.alunos.map(a => <li key={`${a.turmaId}|${a.alunoId}`}><AlunoItem a={a} grupo={g.grupo} d={d} ocupado={!!ocupado} pedido={pedido} rodar={rodar} /></li>)}</ul>
    </GrupoResultado>)}
    <section aria-labelledby="tit-avisos"><h2 id="tit-avisos">Situação que mudou</h2>
      {!d.avisos.length ? <p>Nenhum aviso.</p> : <ul>{d.avisos.map(v => <li key={v.id}>{dataBr(v.criadoEm)} · {nomes.get(v.alunoId) ?? 'Aluno'} · {turmaNome.get(v.turmaId) ?? 'Turma'} · {v.disciplina}: {FRASE_AVISO(v.de, v.para)}.</li>)}</ul>}
    </section>
  </>;
}

function Encerramento({ turmaId, turma, materia, ocupado, pedido, rodar }: { turmaId: string; turma: string; materia: string; ocupado: boolean; pedido: (c: string) => string; rodar: Rodar }) {
  const [aberta, setAberta] = useState(false);
  const [ciente, setCiente] = useState(false);
  const [conta, setConta] = useState<Awaited<ReturnType<typeof conferirMateria>> | null>(null);
  const pendentes = conta && 'pendentes' in conta ? conta.pendentes ?? null : null;
  const chave = `enc|${turmaId}|${materia}`;
  function abrir() {
    setAberta(true); setConta(null);
    void conferirMateria({ turmaId, disciplina: materia }).catch(() => ({ erro: 'Não foi possível conectar.' })).then(setConta);
  }
  return <>{turma} · {materia}{' '}
    {!aberta ? <button type="button" disabled={ocupado} aria-label={`Encerrar ${materia} na turma ${turma}`} onClick={abrir}>Encerrar</button>
      : <form method="post" onSubmit={e => { e.preventDefault(); if (!ciente || pendentes === null) return; void rodar(chave, () => encerrar({ turmaId, disciplina: materia, pedido: pedido(chave) })); }}>
        <fieldset disabled={ocupado}><legend>Conferir encerramento</legend>
          <p>Turma: <strong>{turma}</strong>. Matéria: <strong>{materia}</strong>.</p>
          <p role="status">{!conta ? 'Conferindo as pendências…' : pendentes === null ? 'Não foi possível conferir as pendências. Cancele e tente de novo.' : `${pendentes} ${pendentes === 1 ? 'aluno ainda tem' : 'alunos ainda têm'} prova sem nota.`}</p>
          <p>Depois de encerrar, não dá para reabrir as notas desta matéria.</p>
          <label><input type="checkbox" checked={ciente} onChange={e => setCiente(e.target.checked)} /> Conferi as pendências e entendi que não dá para reabrir</label>
          <div className={styles.acoes}><button type="submit" disabled={!ciente || pendentes === null}>Confirmar encerramento de {materia} na turma {turma}</button>
          <button type="button" className="secundario" onClick={() => { setAberta(false); setCiente(false); }}>Cancelar</button></div>
        </fieldset>
      </form>}
  </>;
}

function AlunoItem({ a, grupo, d, ocupado, pedido, rodar }: { a: Aluno; grupo: string; d: Ok; ocupado: boolean; pedido: (c: string) => string; rodar: Rodar }) {
  const [motivo, setMotivo] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [ciente, setCiente] = useState(false);
  const chaveC = `conf|${a.alunoId}`; const chaveD = `desf|${a.alunoId}`;
  const [detalhe, setDetalhe] = useState<Detalhe | null>(null);
  const [aberto, setAberto] = useState(false);
  const pronto = detalhe && 'notas' in detalhe ? detalhe : null;
  const recuperacao = (disciplina: string) => nota(pronto?.materias?.find(x => x.disciplina === disciplina)?.recuperacaoNota ?? null);
  function abrir() {
    setAberto(true); if (pronto) return;
    setDetalhe(null);
    void conferirAluno({ turmaId: a.turmaId, alunoId: a.alunoId, disciplinas: a.materias.map(m => m.disciplina) })
      .catch(() => ({ erro: 'Não foi possível conectar. Tente novamente.' })).then(setDetalhe);
  }
  return <>
    <strong>{a.nome}</strong> · {a.turma}
    <ul>{a.materias.map(m => <li key={m.disciplina}>{m.disciplina}: média {nota(m.media)} de {nota(d.mediaExigida)} exigida · {m.situacao ? ROTULO_MATERIA[m.situacao] : 'Sem média definida'}{m.previa ? ' (prévia)' : ''}</li>)}</ul>
    <button type="button" className="secundario" aria-expanded={aberto} aria-label={`${aberto ? 'Esconder' : 'Ver'} notas de ${a.nome}`} onClick={() => aberto ? setAberto(false) : abrir()}>{aberto ? 'Esconder notas' : 'Ver notas'}</button>
    {aberto && !detalhe && <p role="status">Carregando as notas…</p>}
    {aberto && detalhe && !pronto && <p role="alert">Não foi possível ver as notas. Esconda e abra de novo.</p>}
    {aberto && pronto && <>
      <ul>{pronto.materias?.filter(x => x.pendentes > 0 || x.recuperacaoNota !== null).map(x => <li key={x.disciplina}>{x.disciplina}: {x.pendentes > 0 && `${x.pendentes} ${x.pendentes === 1 ? 'prova sem nota' : 'provas sem nota'}. `}{x.recuperacaoNota !== null && `Recuperação: ${nota(x.recuperacaoNota)}.`}</li>)}</ul>
      {pronto.notas?.length ? <ul>{pronto.notas.map(n => <li key={n.id}>{n.disciplina} · {n.titulo} · {dataPura(n.data)}: {nota(n.valor)}</li>)}</ul> : <p>Nenhuma nota publicada nesta turma.</p>}
    </>}
    {a.decisao && <p>Reprovação confirmada em {dataBr(a.decisao.em)}.</p>}
    {d.direcao && grupo === 'proposta' && (!confirmando
      ? <button type="button" disabled={ocupado} aria-label={`Rever antes de confirmar: ${a.nome}`} onClick={() => { setConfirmando(true); abrir(); }}>Rever antes de confirmar</button>
      : <form method="post" onSubmit={e => { e.preventDefault(); if (!ciente || !pronto) return; void rodar(chaveC, () => confirmar({ anoLetivo: d.ano, alunoId: a.alunoId, pedido: pedido(chaveC) })); }}>
        <fieldset disabled={ocupado}><legend>Conferir reprovação de {a.nome}</legend>
          <p>Aluno: <strong>{a.nome}</strong>. Turma: {a.turma}.</p>
          <ul>{a.materias.filter(m => !m.previa && m.situacao === 'reprovado_na_materia').map(m => <li key={m.disciplina}>{m.disciplina}: média do ano {nota(m.media)}; nota da recuperação {recuperacao(m.disciplina)}; média exigida {nota(d.mediaExigida)}.</li>)}</ul>
          <p>Ao confirmar, o aluno passa a ver a decisão de reprovação no próprio resultado.</p>
          <label><input type="checkbox" checked={ciente} onChange={e => setCiente(e.target.checked)} /> Conferi as notas e quero confirmar a reprovação</label>
          <div className={styles.acoes}><button type="submit" disabled={!ciente || !pronto} aria-label={`Confirmar reprovação de ${a.nome}`}>Confirmar reprovação</button>
          <button type="button" className="secundario" onClick={() => { setConfirmando(false); setCiente(false); }}>Cancelar</button></div>
        </fieldset>
      </form>)}
    {d.direcao && (grupo === 'retido' || grupo === 'rever') && <form method="post" onSubmit={e => { e.preventDefault(); if (!motivoValido(motivo)) return; void rodar(chaveD, () => desfazer({ anoLetivo: d.ano, alunoId: a.alunoId, pedido: pedido(chaveD), motivo: motivo.trim() })); }}>
      <label htmlFor={`m-${a.turmaId}-${a.alunoId}`}>Motivo para desfazer (10 a 500 letras)</label>
      <textarea id={`m-${a.turmaId}-${a.alunoId}`} required minLength={10} maxLength={500} rows={3} spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off" value={motivo} onChange={e => setMotivo(e.target.value)} />
      <button type="submit" disabled={ocupado || !motivoValido(motivo)} aria-label={`Desfazer reprovação de ${a.nome}`}>Desfazer reprovação</button></form>}
  </>;
}
