'use client';
import { useEffect, useState } from 'react';
import { consultarPendentesSegundaChamada } from './acoes';

type Pendente = { id: string; titulo: string; data: string; total: number };
/** Na lista de provas: fica enquanto houver aluno que faltou sem segunda chamada. Sem janela; nada é criado aqui. */
export function PendentesSegundaChamada({ revisao }: { revisao?: string }) {
  const [itens, setItens] = useState<Pendente[]>([]);
  const [erro, setErro] = useState('');
  useEffect(() => {
    let ativo = true;
    void consultarPendentesSegundaChamada().then(r => { if (!ativo) return; setItens('pendentes' in r && r.pendentes ? r.pendentes : []); setErro('erro' in r && r.erro ? r.erro : ''); })
      .catch(() => { if (ativo) setErro('Não foi possível ver quem faltou.'); });
    return () => { ativo = false; };
  }, [revisao]);
  if (erro) return <p role="status">{erro}</p>;
  if (!itens.length) return null;
  return <section aria-labelledby="tit-pendentes-sc">
    <h2 id="tit-pendentes-sc">Segunda chamada pendente</h2>
    <ul>{itens.map(p => <li key={p.id}>
      {p.titulo} · {p.data.split('-').reverse().join('/')}: {p.total === 1 ? '1 aluno faltou' : `${p.total} alunos faltaram`}.{' '}
      <a className="acao" href={`/professor/provas/segunda-chamada?origem=${p.id}`} aria-label={`Gerar segunda chamada de ${p.titulo}`}>Gerar segunda chamada</a>
    </li>)}</ul>
  </section>;
}
