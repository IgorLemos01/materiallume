'use client';
import { useMemo, useState } from 'react';
import { Fechamento } from '../fechamento';
import type { LinhaFechamento, PedidoFechamento } from '../../../../../lib/professor/fechamento';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export default function Cenario() {
  const [conflito, setConflito] = useState(false);
  const [chamadas, setChamadas] = useState(0);
  const servico = useMemo(() => {
    const linhas: LinhaFechamento[] = Array.from({ length: 40 }, (_, i) => ({ id: id(i + 100), valor: 5, nome: `Estudante de teste ${String(i + 1).padStart(2, '0')}`, situacao: i < 20 ? 'pronta' : (['rever', 'sem_folha', 'ausente', 'sem_consentimento'] as const)[i % 4]! }));
    return {
      alterar: () => { linhas[0]!.valor = 8; setConflito(true); },
      carregar: async () => ({ linhas: structuredClone(linhas) }),
      executar: async (p: PedidoFechamento) => {
        setChamadas(n => n + 1);
        await new Promise(resolve => setTimeout(resolve, 100));
        return { resultados: p.alunos.map(alunoId => {
          const linha = linhas.find(l => l.id === alunoId)!;
          if (p.valoresEsperados?.[alunoId] !== linha.valor) return { alunoId, ok: false, motivo: 'A nota mudou. Atualize o resumo e confira o novo valor.' };
          if (alunoId === id(102)) { linha.situacao = 'sem_consentimento'; return { alunoId, ok: false, motivo: 'Sem consentimento vigente' }; }
          linha.situacao = p.acao === 'confirmar' ? 'confirmada' : 'publicada';
          return { alunoId, ok: true, motivo: 'Concluído' };
        }) };
      },
    };
  }, []);
  return <><h1>Revisão da turma de teste</h1><p>Chamadas de fechamento: {chamadas}</p><button onClick={() => servico.alterar()}>Simular outra aba</button>{conflito && <p>Outra aba salvou 8 pontos.</p>}<Fechamento avaliacaoId={id(1)} servico={servico} atualizar={async () => {}} /></>;
}
