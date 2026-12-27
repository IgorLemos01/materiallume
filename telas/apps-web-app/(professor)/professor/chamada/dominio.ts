import type { AulaNaChamada, SituacaoDaPresenca } from '../../../../../../packages/server/src/sala/tipos';
import type { RepositorioSala } from '../../../../../../packages/server/src/sala/tipos';
import type { AlunoDaTurma } from '../aula/dominio';

export type AlunoNaChamada = Omit<AulaNaChamada['alunos'][number], 'alunoId'> & {
  alunoId: string;
  nome: string;
};

export type AulaNaChamadaView = Omit<AulaNaChamada, 'alunos'> & { alunos: AlunoNaChamada[]; nomesIndisponiveis?: boolean };

export const SITUACOES: { valor: SituacaoDaPresenca; rotulo: string }[] = [
  { valor: 'presente', rotulo: 'Presente' },
  { valor: 'atrasado', rotulo: 'Atrasado' },
  { valor: 'faltou', rotulo: 'Faltou' },
  { valor: 'falta_justificada', rotulo: 'Falta justificada' },
];

/** Registro antigo não tem `situacao`: continua Presente ou Faltou pelo booleano, sem migrar dado. */
export function situacaoDe(aluno: { presente: boolean; situacao?: SituacaoDaPresenca | null }): SituacaoDaPresenca {
  return aluno.situacao ?? (aluno.presente ? 'presente' : 'faltou');
}

export function rotuloDaSituacao(situacao: SituacaoDaPresenca): string {
  return SITUACOES.find((s) => s.valor === situacao)?.rotulo ?? 'Faltou';
}

/** Texto do estado ao lado do nome: a situação e, quando há, a mesa. */
export function estadoDaPresenca(aluno: { presente: boolean; semMesa: boolean; numeroDaMesa: number | null; situacao?: SituacaoDaPresenca | null }): string {
  const rotulo = rotuloDaSituacao(situacaoDe(aluno));
  if (!aluno.presente) return rotulo;
  return aluno.semMesa ? `${rotulo} sem mesa` : `${rotulo} · mesa ${aluno.numeroDaMesa ?? '—'}`;
}

/** A tela avisa uma vez quando o banco ainda não recebeu a 0066. */
export function situacoesIndisponiveis(aulas: AulaNaChamadaView[]): boolean {
  return aulas.some((a) => a.situacaoIndisponivel);
}

/** Junta a lista de alunos (com nomes) com a presença lida do banco. */
export function juntarChamada(aulas: AulaNaChamada[], alunos: AlunoDaTurma[]): AulaNaChamadaView[] {
  const nome = new Map(alunos.map((a) => [a.id, a.nome]));
  return aulas.map((a) => ({
    ...a,
    // Banco sem a 0075: quem saiu da turma não vem na lista e aparece como "Aluno".
    nomesIndisponiveis: a.alunos.some((p) => !nome.has(p.alunoId)),
    alunos: a.alunos
      .map((p) => ({ ...p, nome: nome.get(p.alunoId) ?? 'Aluno' }))
      .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR')),
  }));
}

/** A tela avisa uma vez quando falta o nome de quem saiu da turma (banco sem a 0075). */
export function nomesIndisponiveis(aulas: AulaNaChamadaView[]): boolean {
  return aulas.some((a) => a.nomesIndisponiveis);
}

/** Erro de leitura sobe; nunca vira lista vazia ("todos ausentes"). */
export async function lerChamada(
  repo: Pick<RepositorioSala, 'chamadasDoDia'>, turmaId: string, dia: string, professorId: string, alunos: AlunoDaTurma[],
): Promise<AulaNaChamadaView[]> {
  return juntarChamada(await repo.chamadasDoDia(turmaId, dia, professorId), alunos);
}

export function resumoDaChamada(aula: AulaNaChamadaView) {
  const presentes = aula.alunos.filter((a) => a.presente).length;
  const semMesa = aula.alunos.filter((a) => a.presente && a.semMesa).length;
  const atrasados = aula.alunos.filter((a) => situacaoDe(a) === 'atrasado').length;
  const justificadas = aula.alunos.filter((a) => situacaoDe(a) === 'falta_justificada').length;
  return { presentes, ausentes: aula.alunos.length - presentes, semMesa, atrasados, justificadas };
}

/** Data visível no fuso da escola, DD/MM/AAAA. */
export function formatarDia(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(new Date(iso));
}

export function horaDaAula(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date(iso));
}

/** Hoje no fuso da escola (valor do input type=date). */
export function hojeNaEscola(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(agora);
}

export function diaValido(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano = 0, mes = 0, dia = 0] = valor.split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia;
}

/** Quem já teve mesa volta para ela; "sem mesa" só para quem nunca teve. */
export function voltaSemMesa(aluno: { numeroDaMesa: number | null }): boolean {
  return aluno.numeroDaMesa == null;
}

export function textoMarcarPresente(aluno: { nome: string; numeroDaMesa: number | null }): string {
  return voltaSemMesa(aluno)
    ? `Marcar ${aluno.nome} presente sem mesa`
    : `Marcar ${aluno.nome} presente na mesa ${aluno.numeroDaMesa}`;
}
