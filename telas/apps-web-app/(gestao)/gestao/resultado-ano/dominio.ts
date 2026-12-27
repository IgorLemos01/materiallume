import type { ResultadoAno, SituacaoMateria } from '@lume/contracts';

export type AlunoAno = ResultadoAno['itens'][number];
export type Grupo = 'rever' | 'proposta' | 'retido' | 'recuperacao' | 'andamento' | 'passou' | 'sem_media';

export const TITULO_GRUPO: Record<Grupo, string> = {
  rever: 'A direção precisa rever',
  proposta: 'Reprovação proposta, aguardando confirmação',
  retido: 'Reprovação confirmada',
  recuperacao: 'Em recuperação',
  andamento: 'Em andamento (resultado ainda não fechou)',
  passou: 'Passou',
  sem_media: 'Sem média da escola definida',
};
export const ORDEM_GRUPOS: Grupo[] = ['rever', 'proposta', 'retido', 'recuperacao', 'andamento', 'sem_media', 'passou'];

export const ROTULO_MATERIA: Record<SituacaoMateria, string> = {
  em_andamento: 'Em andamento', aprovado: 'Passou', em_recuperacao: 'Em recuperação',
  aprovado_na_recuperacao: 'Passou na recuperação', reprovado_na_materia: 'Abaixo da média',
};

/** O grupo mais urgente do aluno decide onde ele aparece. */
export function grupoDoAluno(a: AlunoAno): Grupo {
  if (a.retencaoSemProposta) return 'rever';
  if (a.decisao) return 'retido';
  if (a.propostaRetencao) return 'proposta';
  const s = a.materias.map(m => m.situacao);
  if (!a.materias.length) return 'andamento';
  if (s.includes('em_recuperacao')) return 'recuperacao';
  if (a.materias.some(m => m.previa) || s.includes('em_andamento')) return 'andamento';
  if (s.includes(null)) return 'sem_media';
  return 'passou';
}

export type PorGrupo = { grupo: Grupo; titulo: string; alunos: (AlunoAno & { turma: string; turmaId: string })[] };
export function agruparPorSituacao(turmas: { id: string; nome: string; ano: ResultadoAno }[]): PorGrupo[] {
  const mapa = new Map<Grupo, PorGrupo['alunos']>();
  for (const t of turmas) for (const a of t.ano.itens) {
    const g = grupoDoAluno(a);
    mapa.set(g, [...(mapa.get(g) ?? []), { ...a, turma: t.nome, turmaId: t.id }]);
  }
  return ORDEM_GRUPOS.filter(g => mapa.has(g)).map(g => ({ grupo: g, titulo: TITULO_GRUPO[g], alunos: mapa.get(g)!.sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR') || x.alunoId.localeCompare(y.alunoId)) }));
}

/** Matérias que ainda não fecharam na turma: botão de encerrar. */
export function materiasAbertas(ano: ResultadoAno): string[] {
  return [...new Set(ano.itens.flatMap(a => a.materias.filter(m => m.previa).map(m => m.disciplina)))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

export const nota = (n: number | null) => (n === null ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }));
export const dataBr = (iso: string, fuso = 'America/Sao_Paulo') => new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));
export const dataPura = (d: string) => d.slice(0, 10).split('-').reverse().join('/');
export const motivoValido = (m: string) => { const t = m.trim().length; return t >= 10 && t <= 500; };

export const FRASE_AVISO = (de: SituacaoMateria, para: SituacaoMateria) => `Mudou de "${ROTULO_MATERIA[de]}" para "${ROTULO_MATERIA[para]}"`;
