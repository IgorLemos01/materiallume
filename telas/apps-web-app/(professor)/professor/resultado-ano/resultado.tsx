'use client';
import { useEffect, useMemo, useState } from 'react';
import type { ResultadoMateria } from '@lume/contracts';
import { Carregando, Erro, SemPermissao, Vazio } from '../../../../components/estado';
import { consultarMateriasDoProfessor, consultarResultadoMateria } from './acoes';
import { Recuperacao } from './recuperacao';
import { formatarNota, ordenarPendenciasPrimeiro, rotuloSituacao, textoPendencia } from './dominio';

type Materias = Awaited<ReturnType<typeof consultarMateriasDoProfessor>>;
type Lista = Extract<Materias, { materias: unknown }>['materias'];

export function Resultado() {
  const [m, setM] = useState<Materias | null>(null);
  const [i, setI] = useState(0);
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    setM(null);
    void consultarMateriasDoProfessor().then(setM).catch(() => setM({ erro: 'Não foi possível conectar. Tente novamente.' }));
  }, [tentativa]);
  if (!m) return <Carregando>Carregando…</Carregando>;
  if ('semPermissao' in m) return <SemPermissao><h2>Sem permissão</h2><p>Entre com seu perfil de professor.</p></SemPermissao>;
  if ('erro' in m) return <Erro tentarNovamente={<button type="button" onClick={() => setTentativa(t => t + 1)}>Tentar de novo</button>}><p>{m.erro}</p></Erro>;
  const materias: Lista = m.materias;
  if (!materias.length) return <Vazio><h2>Nenhuma matéria</h2><p>Você ainda não tem turma e matéria atribuídas.</p></Vazio>;
  const atual = materias[Math.min(i, materias.length - 1)]!;
  return <>
    <form method="post" onSubmit={e => e.preventDefault()} style={{ marginBlockEnd: '1.5rem' }}>
      <label htmlFor="materia">Turma e matéria</label>
      <select id="materia" value={i} onChange={e => setI(Number(e.target.value))}>
        {materias.map((x, k) => <option key={`${x.turmaId}|${x.disciplina}`} value={k}>{x.turma} · {x.disciplina}</option>)}
      </select>
    </form>
    <Materia key={`${atual.turmaId}|${atual.disciplina}`} turmaId={atual.turmaId} disciplina={atual.disciplina} />
  </>;
}

function Materia({ turmaId, disciplina }: { turmaId: string; disciplina: string }) {
  const [r, setR] = useState<Awaited<ReturnType<typeof consultarResultadoMateria>> | null>(null);
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    let ativo = true;
    setR(null);
    void consultarResultadoMateria({ turmaId, disciplina }).then(x => { if (ativo) setR(x); }).catch(() => { if (ativo) setR({ erro: 'Não foi possível conectar. Tente novamente.' }); });
    return () => { ativo = false; };
  }, [turmaId, disciplina, tentativa]);
  if (!r) return <Carregando>Carregando…</Carregando>;
  if ('semPermissao' in r) return <SemPermissao><h2>Sem permissão</h2><p>Você não tem acesso a esta matéria.</p></SemPermissao>;
  if ('erro' in r) return <Erro tentarNovamente={<button type="button" onClick={() => setTentativa(t => t + 1)}>Tentar de novo</button>}><p>{r.erro}</p></Erro>;
  return <><Tabela r={r.resultado} /><Recuperacao turmaId={turmaId} disciplina={disciplina} resultado={r.resultado} /></>;
}

function Tabela({ r }: { r: ResultadoMateria }) {
  const itens = useMemo(() => ordenarPendenciasPrimeiro(r.itens), [r.itens]);
  const previa = !r.encerrada;
  if (!itens.length) return <Vazio><h2>Sem alunos</h2><p>Esta turma não tem alunos nesta matéria.</p></Vazio>;
  const comPendencia = itens.filter(x => x.pendentes > 0).length;
  return <section aria-labelledby="tit-res">
    <h2 id="tit-res">Média do ano</h2>
    <p>Média da escola: <strong>{formatarNota(r.mediaEscola)}</strong>{r.mediaEscola === null && ' (ainda não definida)'}</p>
    {previa && <p role="status">O resultado ainda não fechou. As situações abaixo são prévia.</p>}
    {r.semConsentimento > 0 && <p role="status">{r.semConsentimento === 1 ? '1 aluno não aparece' : `${r.semConsentimento} alunos não aparecem`} por falta de consentimento.</p>}
    {comPendencia > 0 && <p role="status"><strong>{comPendencia === 1 ? '1 aluno com pendência' : `${comPendencia} alunos com pendência`}</strong>, no alto da lista.</p>}
    <div className="tabela-rolavel" role="region" aria-label="Notas por aluno" tabIndex={0}><table>
      <caption>Alunos da turma</caption>
      <thead><tr><th scope="col">Aluno</th><th scope="col">Média do ano</th><th scope="col">Recuperação</th><th scope="col">Situação</th><th scope="col">Pendência</th></tr></thead>
      <tbody>{itens.map(x => <tr key={x.alunoId}>
        <th scope="row">{x.nome}</th>
        <td>{formatarNota(x.media)}</td>
        <td>{formatarNota(x.recuperacaoNota)}</td>
        <td>{rotuloSituacao(x)}</td>
        <td>{x.pendentes > 0 ? textoPendencia(x.pendentes) : '—'}</td>
      </tr>)}</tbody>
    </table></div>
  </section>;
}
