import type { RepositorioSalaMemoria } from '../../../../../../packages/server/src/sala/memoria';
import type { RepositorioSala } from '../../../../../../packages/server/src/sala/tipos';
import { PROFESSOR_TESTE, TURMA_TESTE } from '../../../../lib/sala/contexto';
import type { PlanoSalvo } from '../copiloto/dominio';
import { listarPlanos } from '../copiloto/planos';

/** O copiloto do modo de teste usa outra turma fictícia; aqui ela vale como a turma da sala. */
export const TURMA_DO_COPILOTO_TESTE = '00000000-0000-4000-8000-000000000001';

export type PlanoParaEscolher = { planoId: string; titulo: string; aprovadoEm: string; etapas: number; minutos: number };

export function paraEscolher(p: PlanoSalvo): PlanoParaEscolher {
  return {
    planoId: p.plano_id, titulo: p.titulo, aprovadoEm: p.aprovado_em,
    etapas: p.conteudo.etapas.length, minutos: p.conteudo.etapas.reduce((t, e) => t + e.minutos, 0),
  };
}

/**
 * Só no modo de teste (memória): o banco real confere o plano sozinho (0049). Aqui copia para o repositório
 * em memória os planos que o copiloto de teste guarda; o que sumiu da lista (arquivado) vira arquivado.
 */
export async function espelharPlanosDeTeste(repo: RepositorioSala, turmaId: string, professorId: string): Promise<void> {
  // Sem instanceof: o Next carrega a classe em bundles separados.
  if (!(repo as Partial<RepositorioSalaMemoria>).planos || !(repo as Partial<RepositorioSalaMemoria>).recursos || turmaId !== TURMA_TESTE || professorId !== PROFESSOR_TESTE) return;
  const mem = repo as RepositorioSalaMemoria;
  const atuais = await listarPlanos(TURMA_DO_COPILOTO_TESTE);
  const ids = new Set(atuais.map((p) => p.plano_id));
  for (const p of mem.planos) if (!ids.has(p.planoId)) p.arquivado = true;
  for (const p of atuais) {
    if (!mem.planos.some((x) => x.planoId === p.plano_id && x.versao === p.versao)) {
      mem.planos.push({ planoId: p.plano_id, versao: p.versao, turmaId: TURMA_TESTE, professorId: PROFESSOR_TESTE, conteudo: p.conteudo });
    }
    for (const e of p.conteudo.etapas) {
      if (e.recursoId && !mem.recursos.has(e.recursoId)) mem.recursos.set(e.recursoId, { titulo: e.recursoId, url: 'https://exemplo.org/', fonte: 'Exemplo', licenca: 'CC BY', licencaVerificada: true });
    }
  }
}
