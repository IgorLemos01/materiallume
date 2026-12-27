import { PRESENCA_MINIMA_PERCENTUAL, FALTAS_SEGUIDAS_RISCO, type RepositorioIndicadores } from "./dominio";
import type { RepositorioIndicadores as IndicadoresServidor } from "../../../../../../packages/server/src/provas/tipos";

/** Uma instância por requisição: nunca compartilhar resultados de sessões diferentes. */
export function adaptarIndicadores(servidor: IndicadoresServidor): RepositorioIndicadores {
  const presencas = new Map<string, ReturnType<IndicadoresServidor['presencaDaTurma']>>();
  function lerPresenca(turmaId: string) {
    let resultado = presencas.get(turmaId);
    if (!resultado) {
      resultado = servidor.presencaDaTurma(turmaId);
      presencas.set(turmaId, resultado);
    }
    return resultado;
  }
  return {
    async habilidadesDaTurma(id) {
      return (await servidor.habilidadesDaTurma(id)).map(h => ({
        habilidade: h.habilidade, alunos: h.alunos, percentualAcerto: h.percentual,
      }));
    },
    riscoDaTurma: id => servidor.riscoDaTurma(id),
    async presencaDaTurma(id) {
      const linhas = await lerPresenca(id);
      if (!linhas.length) return null;
      const registros = linhas.reduce((s, p) => s + p.registros, 0);
      const presencas = linhas.reduce((s, p) => s + p.presencas, 0);
      return {
        alunos: linhas.length, registros, presencas,
        faltas: linhas.reduce((s, p) => s + p.faltas, 0),
        percentual: registros ? presencas / registros * 100 : null,
        alunosEmRisco: linhas.filter(p => p.emRisco).length,
      };
    },
    async presencaDosAlunos(id) {
      return (await lerPresenca(id)).map(p => ({
        ...p,
        // A RPC não fornece o dia da última falta. Não inferir que não houve falta.
        ultimaFalta: undefined,
        riscoFrequencia: p.percentual < PRESENCA_MINIMA_PERCENTUAL,
        riscoFaltasSeguidas: p.faltasConsecutivas >= FALTAS_SEGUIDAS_RISCO,
      }));
    },
  };
}

// Ligação com o banco ainda não existe: depende do login do professor (F1-2).
// No modo de demonstração (LUME_E2E=1), usa habilidades fictícias para mostrar
// o código e a descrição oficial. A versão real lerá, com security_invoker e
// filtro por turma_id (nivel = 'turma' na risco):
//   indicadores_turma_habilidade, indicadores_risco_aluno (0005),
//   indicadores_presenca_turma, indicadores_presenca_aluno (0006),
// e mapeará snake_case para o domínio.
export const repositorioPadrao: RepositorioIndicadores = {
  async habilidadesDaTurma(turmaId) {
    if (turmaId !== '00000000-0000-4000-8000-0000000000b1') return [];
    return [
      { habilidade: 'EF06MA01', alunos: 20, percentualAcerto: 72.5 },
      { habilidade: 'EF06MA02', alunos: 20, percentualAcerto: 48 },
    ];
  },
  async riscoDaTurma() {
    return [];
  },
  async presencaDaTurma() {
    return null;
  },
  async presencaDosAlunos() {
    return [];
  },
};
