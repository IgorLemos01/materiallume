'use client';
import { useEffect, useState } from 'react';
import { consultarFaltosos } from './acoes';

/** Sugestão sem janela: só aparece enquanto houver aluno que faltou sem segunda chamada. Nada é criado aqui. */
export function SugestaoSegundaChamada({ avaliacaoId, revisao, semNomes = false }: { avaliacaoId: string; revisao?: string; semNomes?: boolean }) {
  const [nomes, setNomes] = useState<{ id: string; nome: string }[]>([]);
  const [erro, setErro] = useState(false);
  const [dispensada, setDispensada] = useState(false);
  useEffect(() => {
    let ativo = true; setNomes([]); setErro(false); setDispensada(false);
    void consultarFaltosos(avaliacaoId).then(r => { if (ativo) { setNomes('nomes' in r && r.nomes ? r.nomes : []); setErro('erro' in r && r.erro === 'indisponivel'); } })
      .catch(() => { if (ativo) setErro(true); });
    return () => { ativo = false; };
  }, [avaliacaoId, revisao]);
  if (erro) return <p role="status">Não foi possível ver quem faltou. Tente de novo mais tarde.</p>;
  if (!nomes.length || dispensada) return null;
  const n = nomes.length;
  return <section aria-label="Segunda chamada">
    <h3>{n === 1 ? '1 aluno faltou.' : `${n} alunos faltaram.`} Gerar a segunda chamada?</h3>
    <ul>{nomes.map((a, i) => <li key={a.id}>{semNomes ? `Estudante ${i + 1}` : a.nome}</li>)}</ul>
    <a className="acao" href={`/professor/provas/segunda-chamada?origem=${avaliacaoId}`}>Gerar segunda chamada</a>
    <button type="button" className="secundario" onClick={() => setDispensada(true)}>Agora não</button>
  </section>;
}
