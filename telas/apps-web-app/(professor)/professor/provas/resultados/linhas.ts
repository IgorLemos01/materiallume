import type { ProvaDoBanco } from '../../../../../lib/professor/provas';

export type AlunoDaProva = { id: string; nome: string };

/** Turma inteira em ordem alfabética: quem não tem folha aparece, para não sumir da planilha. Sem lista (modo de teste), numera. */
export function linhasDaProva(prova: ProvaDoBanco, turma?: AlunoDaProva[]) {
  const ausentes = new Set(prova.ausentes ?? []);
  const comProva = new Set([...prova.respostas.map(r => r.alunoId), ...prova.notas.map(n => n.alunoId), ...ausentes]);
  const falta = (id: string) => {
    const dia = prova.segundaChamada?.[id];
    return dia ? `Segunda chamada em ${dia.split('-').reverse().join('/')}` : 'Ausente';
  };
  const nota = (id: string) => {
    if (ausentes.has(id)) return falta(id);
    const n = prova.notas.find(x => x.alunoId === id);
    return n && n.estado !== 'rascunho' ? n.valor : 'Em revisão';
  };
  if (!turma) return [...comProva].sort().map((id, i) => ({ id, aluno: `Estudante ${i + 1}`, nota: nota(id) }));
  const daTurma = new Set(turma.map(a => a.id));
  // Quem saiu depois da prova mantém o nome (0075 deixa o professor ler o nome dele pela prova daquele dia).
  const nomeDeQuemSaiu = new Map((prova.alunos ?? []).map(a => [a.id, a.nome]));
  return [
    ...[...turma].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(a => ({ id: a.id, aluno: a.nome, nota: ausentes.has(a.id) ? falta(a.id) : comProva.has(a.id) ? nota(a.id) : 'Sem folha' })),
    ...[...comProva].filter(id => !daTurma.has(id)).sort().map(id => ({ id, aluno: nomeDeQuemSaiu.get(id) ?? 'Aluno que saiu da turma', nota: nota(id) })),
  ];
}
