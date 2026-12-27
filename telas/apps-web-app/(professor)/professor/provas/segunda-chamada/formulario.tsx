'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { gerarSegundaChamada, prepararSegundaChamada } from '../acoes';
import { Carregando, Vazio } from '../../../../../components/estado';
import { QuestoesNovas, type Escolha } from './questoes';
import { dataIso } from './dominio';
import { HabilidadeBncc } from '../../../../../components/habilidade-bncc';
import styles from '../nova/nova.module.css';

type Preparo = Awaited<ReturnType<typeof prepararSegundaChamada>>;
const br = (d: string) => d.split('-').reverse().join('/');

export function Formulario({ origemId }: { origemId: string }) {
  const [dados, setDados] = useState<Preparo | null>(null);
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const [dia, setDia] = useState('');
  const data = dataIso(dia);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [feita, setFeita] = useState('');
  const [escolha, setEscolha] = useState<Escolha>({ modo: 'novas', questoes: null });
  // O número da prova nova nasce uma vez: repetir o clique devolve a mesma prova.
  const novaId = useRef(crypto.randomUUID());
  useEffect(() => {
    void prepararSegundaChamada(origemId).then(r => { setDados(r); if ('faltosos' in r && r.faltosos) setEscolhidos(r.faltosos.map(a => a.id)); })
      .catch(() => setDados({ erro: 'Não foi possível conectar. Tente novamente.' }));
  }, [origemId]);
  if (!dados) return <Carregando>Carregando…</Carregando>;
  const volta = <p><Link href="/professor/provas">Voltar para as provas</Link></p>;
  if ('erro' in dados && dados.erro) return <><div role="alert" className="estado"><p>{dados.erro}</p></div>{volta}</>;
  const { origem, faltosos } = dados as Extract<Preparo, { origem: unknown }>;
  if (!faltosos.length) return <><Vazio><h2>Ninguém para a segunda chamada</h2><p>Todos os alunos que faltaram já têm segunda chamada.</p></Vazio>{volta}</>;
  if (feita) return <><p role="status">Segunda chamada criada para {br(data)}.</p><p><Link className="acao" href="/professor/provas">Ver as provas</Link></p></>;
  const habilidades = [...new Set(origem.questoes.map(q => q.habilidade).filter((h): h is string => !!h))];
  async function enviar(e: React.FormEvent) {
    e.preventDefault(); if (ocupado) return;
    if (data < origem.data) { setErro(`A segunda chamada não pode ser antes da prova de origem (${br(origem.data)}).`); return; }
    setOcupado(true); setErro('');
    const r = await gerarSegundaChamada({ avaliacaoId: novaId.current, origemId, alunos: escolhidos, data, titulo: `Segunda chamada${origem.titulo.trim() ? `: ${origem.titulo.trim()}` : ''}`.slice(0, 200), ...(escolha.modo === 'novas' && escolha.questoes ? { questoes: escolha.questoes } : {}) }).catch(() => ({ erro: 'Não foi possível conectar. Tente novamente.' }));
    setOcupado(false);
    if ('erro' in r && r.erro) setErro(r.erro); else setFeita(novaId.current);
  }
  return <form onSubmit={enviar} method="post">
    <p>{origem.titulo} · {origem.disciplina} · {br(origem.data)}</p>
    <p>{origem.questoes.length} questões · {habilidades.length ? <>Habilidades: {habilidades.map((h, i) => <span key={h}>{i > 0 ? ', ' : ''}<HabilidadeBncc codigo={h} /></span>)}</> : 'Sem habilidades'} · Pesos: {origem.questoes.map(q => q.peso.toLocaleString('pt-BR')).join(', ')}</p>
    <label htmlFor="data">Data da segunda chamada (DD/MM/AAAA)</label>
    <input id="data" required inputMode="numeric" placeholder="DD/MM/AAAA" pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}" maxLength={10} autoComplete="off" value={dia} onChange={e => setDia(e.target.value)} />
    <fieldset><legend>Alunos que faltaram</legend>
      {faltosos.map(a => <label key={a.id}><input type="checkbox" checked={escolhidos.includes(a.id)}
        onChange={e => setEscolhidos(l => e.target.checked ? [...l, a.id] : l.filter(x => x !== a.id))} />{a.nome}</label>)}
    </fieldset>
    <QuestoesNovas turmaId={origem.turmaId} disciplina={origem.disciplina} data={data} aoMudar={setEscolha}
      vagas={origem.questoes.map(q => ({ numero: q.numero, tipo: q.tipo, peso: q.peso, habilidade: q.habilidade }))} />
    {erro && <div role="alert" className="estado"><p>{erro}</p></div>}
    <div className={styles.acoes}><button type="submit" disabled={ocupado || !escolhidos.length || !data || (escolha.modo === 'novas' && !escolha.questoes)}>Criar segunda chamada</button>
    <Link className="acao secundario" href="/professor/provas">Agora não</Link></div>
  </form>;
}
