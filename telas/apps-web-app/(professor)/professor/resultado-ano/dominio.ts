import type { ResultadoMateria, SituacaoMateria } from '@lume/contracts';

export const ROTULO_SITUACAO: Record<SituacaoMateria, string> = {
  em_andamento: 'Em andamento',
  aprovado: 'Passou',
  em_recuperacao: 'Em recuperação',
  aprovado_na_recuperacao: 'Passou na recuperação',
  reprovado_na_materia: 'Abaixo da média da escola',
};

export type Linha = ResultadoMateria['itens'][number];

/** Pendências primeiro (prova perdida sem segunda chamada); depois por nome. Não muda a lista de entrada. */
export function ordenarPendenciasPrimeiro(itens: readonly Linha[]): Linha[] {
  return [...itens].sort((a, b) => (b.pendentes > 0 ? 1 : 0) - (a.pendentes > 0 ? 1 : 0) || a.nome.localeCompare(b.nome, 'pt-BR') || a.alunoId.localeCompare(b.alunoId));
}

export const formatarNota = (n: number | null) => (n === null ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }));

export function rotuloSituacao(l: Pick<Linha, 'situacao' | 'previa'>): string {
  if (l.situacao === null) return 'Sem média definida';
  if (l.previa) return 'Prévia: o resultado ainda não fechou';
  return ROTULO_SITUACAO[l.situacao];
}

export const textoPendencia = (n: number) => (n === 1 ? '1 prova sem nota' : `${n} provas sem nota`);

/** Quem ficou em recuperação, só com a matéria encerrada. */
export const emRecuperacao = (r: Pick<ResultadoMateria, 'encerrada' | 'itens'>) => r.encerrada ? r.itens.filter(x => x.situacao === 'em_recuperacao') : [];

export const textoRecuperacao = (n: number) => `${n === 1 ? '1 aluno ficou' : `${n} alunos ficaram`} em recuperação. Criar a prova?`;

export type Habilidade = { habilidade: string; percentual: number };
/** As habilidades de menor acerto do grupo no ano (empate: ordem alfabética). */
export function menoresAcertos(h: readonly Habilidade[], max = 5): Habilidade[] {
  return [...h].sort((a, b) => a.percentual - b.percentual || a.habilidade.localeCompare(b.habilidade)).slice(0, max);
}

/** Uma vaga objetiva de peso 2 por questão, ciclando pelas habilidades; sem habilidade, vagas sem habilidade. */
export function vagasDaRecuperacao(h: readonly Habilidade[], total = 5) {
  return Array.from({ length: total }, (_, i) => ({ numero: i + 1, tipo: 'objetiva' as const, peso: 2, habilidade: h.length ? h[i % h.length]!.habilidade : null }));
}
