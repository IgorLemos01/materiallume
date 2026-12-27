// Painel do professor (F5-2): lógica pura, sem React e sem banco.
// Os números vêm das views da 0005 (aprendizagem) e da 0006 (presença), por um adaptador
// (RepositorioIndicadores). Aqui só se organiza e se formata o que a view já calculou.
import { z } from 'zod';

/** Espelho de indicadores_limite_risco() (0005). Só serve para desenhar a linha de referência. */
export const LIMITE_RISCO_PERCENTUAL = 50;
/** Espelho de indicadores_min_habilidades_risco() (0005). Só serve para explicar a regra na tela. */
export const MIN_HABILIDADES_RISCO = 2;
/** Espelho de indicadores_presenca_minima() (0006). */
export const PRESENCA_MINIMA_PERCENTUAL = 75;
/** Espelho de indicadores_faltas_seguidas_risco() (0006). */
export const FALTAS_SEGUIDAS_RISCO = 3;

/** Nome da turma com o ano letivo, como aparece no seletor e no título do painel. */
export function rotuloDaTurma(turma: { nome: string; anoLetivo: number | null }): string {
  return turma.anoLetivo === null ? turma.nome : `${turma.nome} · ${turma.anoLetivo}`;
}

/** Turma como a tela precisa: a leitura compartilhada mais o ano letivo. */
export type TurmaDaTela = { id: string; escolaId: string; nome: string; anoLetivo: number | null };

const LinhaDaTurma = z.object({
  id: z.uuid(),
  escola_id: z.uuid(),
  nome: z.string().trim().min(1),
  ano_letivo: z.number().int().min(2000).max(2100),
});

/** Junta o ano letivo às turmas que `turmasDaConsulta` já validou. Formato inesperado é falha de leitura. */
export function comAnoLetivo(
  turmas: { id: string; escolaId: string; nome: string }[],
  linhas: unknown,
): TurmaDaTela[] {
  const lidas = z.array(LinhaDaTurma).safeParse(linhas);
  if (!lidas.success) throw new Error('turmas_indisponiveis');
  const anoPorId = new Map(lidas.data.map((linha) => [linha.id, linha.ano_letivo]));
  return turmas.map((turma) => ({ ...turma, anoLetivo: anoPorId.get(turma.id) ?? null }));
}

/**
 * A escolha só vale se estiver na lista que o RLS devolveu. Id inválido e turma de outro
 * professor caem na mesma resposta, sem revelar se a turma existe.
 */
export function resolverTurma(turmas: TurmaDaTela[], pedida: string): { turma?: TurmaDaTela; erro?: string } {
  if (!pedida) return turmas.length === 1 ? { turma: turmas[0] } : {};
  const turma = turmas.find((t) => t.id === pedida);
  return turma ? { turma } : { erro: TURMA_NAO_ENCONTRADA };
}

export const TURMA_NAO_ENCONTRADA = 'Turma não encontrada. Escolha uma das suas turmas.';

/** Linha de indicadores_turma_habilidade, já no formato do domínio. */
export type TurmaHabilidade = {
  habilidade: string;
  alunos: number;
  percentualAcerto: number | null;
};

/** Linha de indicadores_risco_aluno com nivel = 'turma' e escopo_id = a turma. */
export type RiscoAluno = {
  alunoId: string;
  habilidadesAvaliadas: number;
  habilidadesAbaixo: number;
  emRisco: boolean;
};

/** Linha de indicadores_presenca_turma. */
export type PresencaTurma = {
  alunos: number;
  registros: number;
  presencas: number;
  faltas: number;
  percentual: number | null;
  alunosEmRisco: number;
};

/** Linha de indicadores_presenca_aluno (turma = a turma pedida). */
export type PresencaAluno = {
  alunoId: string;
  registros: number;
  presencas: number;
  faltas: number;
  percentual: number;
  faltasConsecutivas: number;
  /** Dia civil AAAA-MM-DD (fuso da escola) da última falta, ou null. */
  ultimaFalta: string | null | undefined;
  riscoFrequencia: boolean;
  riscoFaltasSeguidas: boolean;
  emRisco: boolean;
};

/** Porta de leitura. A versão real lê as views com RLS; os testes usam uma versão em memória. */
export interface RepositorioIndicadores {
  habilidadesDaTurma(turmaId: string): Promise<TurmaHabilidade[]>;
  riscoDaTurma(turmaId: string): Promise<RiscoAluno[]>;
  presencaDaTurma(turmaId: string): Promise<PresencaTurma | null>;
  presencaDosAlunos(turmaId: string): Promise<PresencaAluno[]>;
}

export type LinhaHabilidade = {
  habilidade: string;
  alunos: number;
  percentual: number | null;
  rotulo: string;
};

export type LinhaRisco = {
  /** Nome de exibição neutro ("Aluno 1"). Nunca o nome real nem o id do banco. */
  pseudonimo: string;
  habilidadesAvaliadas: number;
  habilidadesAbaixo: number;
  emRisco: boolean;
};

export type LinhaPresenca = {
  pseudonimo: string;
  rotuloPercentual: string;
  faltas: number;
  faltasConsecutivas: number;
  ultimaFalta: string;
  emRisco: boolean;
  motivos: string[];
};

export type PainelTurma = {
  habilidades: LinhaHabilidade[];
  risco: LinhaRisco[];
  alunosEmRiscoHabilidades: number;
  presenca: {
    /** null quando a turma ainda não tem aula registrada. */
    geral: { rotulo: string; alunos: number; faltas: number; alunosEmRisco: number } | null;
    alunos: LinhaPresenca[];
  };
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ehIdValido(id: string): boolean {
  return UUID.test(id);
}

const formatadorPercentual = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatarPercentual(valor: number | null): string {
  return valor === null ? "Sem dado" : `${formatadorPercentual.format(valor)}%`;
}

/** AAAA-MM-DD → DD/MM/AAAA. Data civil, sem fuso: basta trocar a ordem. */
export function formatarData(iso: string | null | undefined): string {
  if (iso === undefined) return "Não informada";
  if (iso === null) return "Sem falta";
  const [ano, mes, dia] = iso.split("-");
  return `${dia}/${mes}/${ano}`;
}

function motivosDePresenca(p: PresencaAluno): string[] {
  const motivos: string[] = [];
  if (p.riscoFrequencia) motivos.push(`frequência abaixo de ${PRESENCA_MINIMA_PERCENTUAL}%`);
  if (p.riscoFaltasSeguidas) motivos.push(`${FALTAS_SEGUIDAS_RISCO} ou mais faltas seguidas`);
  return motivos;
}

export async function montarPainel(repo: RepositorioIndicadores, turmaId: string): Promise<PainelTurma> {
  const [habilidades, riscos, presencaTurma, presencaAlunos] = await Promise.all([
    repo.habilidadesDaTurma(turmaId),
    repo.riscoDaTurma(turmaId),
    repo.presencaDaTurma(turmaId),
    repo.presencaDosAlunos(turmaId),
  ]);

  // Um pseudônimo por aluno, igual nas duas seções. Ordem pelo id, então é estável.
  const ids = [...new Set([...riscos.map((r) => r.alunoId), ...presencaAlunos.map((p) => p.alunoId)])].sort();
  const pseudonimo = new Map(ids.map((id, i) => [id, `Aluno ${i + 1}`]));
  const nomeDe = (id: string) => pseudonimo.get(id) ?? "Aluno";

  const linhasHabilidade: LinhaHabilidade[] = [...habilidades]
    .sort((a, b) => a.habilidade.localeCompare(b.habilidade, "pt-BR"))
    .map((h) => ({
      habilidade: h.habilidade,
      alunos: h.alunos,
      percentual: h.percentualAcerto,
      rotulo: formatarPercentual(h.percentualAcerto),
    }));

  const risco: LinhaRisco[] = riscos
    .map((r) => ({
      pseudonimo: nomeDe(r.alunoId),
      habilidadesAvaliadas: r.habilidadesAvaliadas,
      habilidadesAbaixo: r.habilidadesAbaixo,
      emRisco: r.emRisco,
    }))
    .sort((a, b) => a.pseudonimo.localeCompare(b.pseudonimo, "pt-BR"));

  const alunosPresenca: LinhaPresenca[] = presencaAlunos
    .map((p) => ({
      pseudonimo: nomeDe(p.alunoId),
      rotuloPercentual: formatarPercentual(p.percentual),
      faltas: p.faltas,
      faltasConsecutivas: p.faltasConsecutivas,
      ultimaFalta: formatarData(p.ultimaFalta),
      emRisco: p.emRisco,
      motivos: motivosDePresenca(p),
    }))
    .sort((a, b) => a.pseudonimo.localeCompare(b.pseudonimo, "pt-BR"));

  return {
    habilidades: linhasHabilidade,
    risco,
    alunosEmRiscoHabilidades: risco.filter((r) => r.emRisco).length,
    presenca: {
      geral: presencaTurma
        ? {
            rotulo: formatarPercentual(presencaTurma.percentual),
            alunos: presencaTurma.alunos,
            faltas: presencaTurma.faltas,
            alunosEmRisco: presencaTurma.alunosEmRisco,
          }
        : null,
      alunos: alunosPresenca,
    },
  };
}
