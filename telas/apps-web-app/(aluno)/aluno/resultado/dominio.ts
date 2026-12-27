import type { AlunoProvasMarcadas, AlunoResultadoAno, SituacaoMateria } from '@lume/contracts';

type Item = AlunoResultadoAno['itens'][number];

/** Frases curtas e respeitosas. Nenhuma compara com colegas. Nunca usam a palavra "reprovado": ela só vem após a confirmação da direção. */
export const FRASE_SITUACAO: Record<SituacaoMateria, string> = {
  em_andamento: 'Em andamento',
  aprovado: 'Você passou',
  em_recuperacao: 'Você vai fazer a recuperação',
  aprovado_na_recuperacao: 'Você passou na recuperação',
  reprovado_na_materia: 'A média ficou abaixo da exigida. A direção ainda vai analisar',
};

export const nota = (n: number | null) => (n === null ? 'sem média ainda' : n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }));
export const dataBr = (iso: string) => /^\d{4}-\d{2}-\d{2}$/.test(iso)
  ? iso.split('-').reverse().join('/')
  : new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));

export function fraseDaMateria(i: Pick<Item, 'situacao' | 'previa'>, decidido = false): string {
  if (decidido && !i.previa && i.situacao === 'reprovado_na_materia') return 'A média ficou abaixo da exigida';
  return i.previa ? 'O resultado ainda não fechou' : FRASE_SITUACAO[i.situacao];
}

export function porAno(itens: readonly Item[]) {
  const anos = [...new Set(itens.map(i => i.anoLetivo))].sort((a, b) => b - a);
  return anos.map(ano => ({ ano, itens: itens.filter(i => i.anoLetivo === ano).sort((a, b) => a.disciplina.localeCompare(b.disciplina, 'pt-BR')) }));
}

export const TIPO_PROVA: Record<AlunoProvasMarcadas[number]['tipo'], string> = { segunda_chamada: 'Segunda chamada', recuperacao: 'Recuperação' };
export const ordenarProvas = (p: AlunoProvasMarcadas) => [...p].sort((a, b) => a.data.localeCompare(b.data) || a.avaliacao_id.localeCompare(b.avaliacao_id));

export const fraseRetido = (ano: number) => `Em ${ano}, a direção confirmou a reprovação. Você vai repetir a série. Converse com sua escola sobre o apoio disponível.`;
