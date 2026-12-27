'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { ResultadoMateria } from '@lume/contracts';
import { Carregando } from '../../../../components/estado';
import { HabilidadeBncc } from '../../../../components/habilidade-bncc';
import { QuestoesNovas, type Escolha } from '../provas/segunda-chamada/questoes';
import { dataIso } from '../provas/segunda-chamada/dominio';
import styles from '../provas/nova/nova.module.css';
import { consultarHabilidadesDaTurma, gerarRecuperacao } from './acoes';
import { emRecuperacao, menoresAcertos, textoRecuperacao, vagasDaRecuperacao, type Habilidade } from './dominio';

const br = (d: string) => d.split('-').reverse().join('/');

/** Sugestão ao encerrar a matéria: criar a prova de recuperação com os alunos já marcados. Nada é criado sem o clique. */
export function Recuperacao({ turmaId, disciplina, resultado }: { turmaId: string; disciplina: string; resultado: ResultadoMateria }) {
  const alunos = emRecuperacao(resultado);
  const [aberta, setAberta] = useState(false);
  if (!alunos.length) return null;
  return <section aria-labelledby="tit-rec">
    <h2 id="tit-rec">Recuperação</h2>
    <p>{textoRecuperacao(alunos.length)}</p>
    {!aberta
      ? <button type="button" onClick={() => setAberta(true)}>Criar a prova</button>
      : <Formulario turmaId={turmaId} disciplina={disciplina} alunos={alunos.map(a => ({ id: a.alunoId, nome: a.nome }))} />}
  </section>;
}

function Formulario({ turmaId, disciplina, alunos }: { turmaId: string; disciplina: string; alunos: { id: string; nome: string }[] }) {
  const [hab, setHab] = useState<Habilidade[] | null>(null);
  const [erroHab, setErroHab] = useState('');
  const [dia, setDia] = useState('');
  const data = dataIso(dia);
  const [escolhidos, setEscolhidos] = useState(alunos.map(a => a.id));
  const [escolha, setEscolha] = useState<Escolha>({ modo: 'novas', questoes: null });
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [feita, setFeita] = useState(false);
  const pedido = useRef(crypto.randomUUID());
  useEffect(() => {
    void consultarHabilidadesDaTurma(turmaId, disciplina).then(r => {
      if ('habilidades' in r && r.habilidades) setHab(menoresAcertos(r.habilidades));
      else { setHab([]); setErroHab('Não foi possível ver as habilidades. As questões ficam sem habilidade.'); }
    }).catch(() => { setHab([]); setErroHab('Não foi possível ver as habilidades. As questões ficam sem habilidade.'); });
  }, [turmaId, disciplina]);
  if (!hab) return <Carregando>Carregando…</Carregando>;
  if (feita) return <><p role="status">Prova de recuperação criada para {br(data)}.</p><p><Link className="acao" href="/professor/provas">Ver as provas</Link></p></>;
  const vagas = vagasDaRecuperacao(hab);
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); if (ocupado) return;
    if (escolha.modo !== 'novas' || !escolha.questoes) return;
    setOcupado(true); setErro('');
    const r = await gerarRecuperacao({ turmaId, disciplina, pedido: pedido.current, data, titulo: `Recuperação: ${disciplina}`.slice(0, 200), alunoIds: escolhidos, questoes: escolha.questoes })
      .catch(() => ({ erro: 'Não foi possível conectar. Tente novamente.' }));
    setOcupado(false);
    if ('erro' in r && r.erro) setErro(r.erro); else setFeita(true);
  }
  return <form onSubmit={enviar} method="post">
    <p>O acerto por habilidade considera a turma inteira. As sugestões usam só habilidades presentes nas provas desta matéria.</p>
    {hab.length > 0 && <div><p>Habilidades de menor acerto no ano:</p><ul>{hab.map(h => <li key={h.habilidade}><HabilidadeBncc codigo={h.habilidade} sufixo={` (${h.percentual.toLocaleString('pt-BR')}%)`} /></li>)}</ul></div>}
    {erroHab && <p role="status">{erroHab}</p>}
    <label htmlFor="data-rec">Data da recuperação (DD/MM/AAAA)</label>
    <input id="data-rec" required inputMode="numeric" placeholder="DD/MM/AAAA" pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}" maxLength={10} autoComplete="off" value={dia} onChange={e => setDia(e.target.value)} />
    <fieldset><legend>Alunos em recuperação</legend>
      {alunos.map(a => <label key={a.id}><input type="checkbox" checked={escolhidos.includes(a.id)}
        onChange={e => setEscolhidos(l => e.target.checked ? [...l, a.id] : l.filter(x => x !== a.id))} />{a.nome}</label>)}
    </fieldset>
    <QuestoesNovas turmaId={turmaId} disciplina={disciplina} data={data} aoMudar={setEscolha} vagas={vagas} semMesmas nomeProva="recuperação" />
    {erro && <div role="alert" className="estado"><p>{erro}</p></div>}
    <div className={styles.acoes}><button type="submit" disabled={ocupado || !escolhidos.length || !data || escolha.modo !== 'novas' || !escolha.questoes}>Criar prova de recuperação</button></div>
  </form>;
}
