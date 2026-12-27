'use client';
import { useMemo, useState } from 'react';
import { Correcao, type Porta } from '../painel';
import type { ProvaDoBanco } from '../../../../../../lib/professor/provas';
import { PedidoCorrecao } from '../../../../../../lib/correcao/correcao';
import type { ItemCorrecaoLida } from '../../../../../../lib/correcao/leitura';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export default function Cenario() {
  const [chamadas, setChamadas] = useState(0);
  const [modo, setModo] = useState('normal');
  const porta = useMemo((): Porta => {
    let prova: ProvaDoBanco = { avaliacao: { id: id(1), turmaId: id(2), titulo: 'Prova sintética', disciplina: 'Matemática', data: '2026-12-13', criadoEm: '2026-12-13T12:00:00Z' }, questoes: [
      { id: id(3), avaliacaoId: id(1), numero: 1, tipo: 'objetiva', gabarito: 'A', peso: 2, habilidade: null },
      { id: id(4), avaliacaoId: id(1), numero: 2, tipo: 'escrita', gabarito: null, peso: 3, habilidade: null },
    ], respostas: [{ id: id(5), questaoId: id(3), alunoId: id(9), lida: 'B', confianca: 1, fonte: 'professor', revisaoPendente: false, lidaEm: '2026-12-13T12:00:00Z', lidoPorModelo: null }], notas: [{ id: id(6), avaliacaoId: id(1), alunoId: id(9), valor: 1, estado: 'publicada', confirmadaPor: id(7), confirmadaEm: '2026-12-13T12:00:00Z' }], alunos: [{ id: id(9), nome: 'Registro sintético' }], ausentes: [], segundaChamada: {} };
    if (modo === 'ausente') { prova.notas = []; prova.ausentes = [id(9)]; }
    let historico: ItemCorrecaoLida[] = [];
    let primeiro = true;
    const pedidos = new Map<string, number>();
    return {
      async carregar() { if (modo === 'permissao') return { erro: 'Sem permissão para esta avaliação.' }; if (modo === 'erro') return { erro: 'Não foi possível carregar esta nota.' }; return { prova: structuredClone(prova) }; },
      async historico() { if (modo === 'indisponivel') return { erro: 'Correções de nota ainda não disponíveis. O resto continua funcionando.' }; return { itens: structuredClone(historico), proximo: null }; },
      async corrigir(entrada) {
        setChamadas(n => n + 1);
        const p = PedidoCorrecao.parse(entrada);
        if (modo === 'indisponivel') return { ok: false, resultado: 'erro', texto: 'Correção de nota ainda não disponível. O resto continua funcionando.' };
        if (modo === 'conflito' && primeiro) { primeiro = false; prova.notas[0]!.valor = 2; return { ok: false, resultado: 'nota_alterada', texto: 'A nota mudou.' }; }
        if (pedidos.has(p.pedido)) return { ok: true, resultado: 'repetida', texto: 'Esta correção já foi feita.', valor: pedidos.get(p.pedido) };
        const antes = prova.notas[0]?.valor ?? null;
        const valor = (antes ?? 0) + (p.itens.some(i => i.questaoId === id(3) && i.lida === 'A') ? 2 : 0) + p.itens.reduce((s, i) => s + (i.pontos ?? 0) - (i.pontosAntes ?? 0), 0);
        if (!prova.notas.length) prova.notas = [{ id: id(6), avaliacaoId: id(1), alunoId: id(9), valor, estado: 'publicada', confirmadaPor: id(7), confirmadaEm: '2026-12-13T12:00:00Z' }];
        prova.notas[0]!.valor = valor; prova.ausentes = [];
        historico = [{ id: id(10), corrigidaEm: '2026-12-14T01:00:00Z', avaliacaoId: id(1), titulo: 'Prova sintética', turma: 'Turma sintética', alunoId: id(9), aluno: 'Registro sintético', valorAntes: antes, valorDepois: valor, ausenteAntes: antes === null, justificativa: p.justificativa, professor: 'Docente sintético', minha: true }];
        pedidos.set(p.pedido, valor);
        if (modo === 'reenvio' && primeiro) { primeiro = false; throw new Error('Rede caiu depois de gravar'); }
        return { ok: true, resultado: 'corrigida', texto: 'Nota corrigida.', valor };
      },
    };
  }, [modo]);
  return <><label>Cenário <select value={modo} onChange={e => setModo(e.target.value)}>{['normal', 'conflito', 'reenvio', 'ausente', 'permissao', 'erro', 'indisponivel'].map(m => <option key={m}>{m}</option>)}</select></label><p>Chamadas: {chamadas}</p><Correcao key={modo} avaliacaoId={id(1)} alunoId={id(9)} porta={porta} /></>;
}
