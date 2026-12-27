import { funcaoAusente, type Periodo } from './periodo';
import type { Vinculo } from '@lume/contracts';

export type Perfil = 'direcao' | 'secretaria';
export type Linha = { id: string; nome: string; habilidade: string; alunos: number | null; percentual: number | null; poucosAlunos: boolean };
/** Para a Secretaria, escola com menos alunos que isto não mostra percentual (identificaria poucos alunos). */
export const MINIMO_ALUNOS_SECRETARIA = 5;
export const TEXTO_POUCOS_ALUNOS = `Menos de ${MINIMO_ALUNOS_SECRETARIA} alunos`;
export const TEXTO_CONTAGEM_OCULTA = `Menos de ${MINIMO_ALUNOS_SECRETARIA}`;
export type LinhaPresenca = { id: string; nome: string; alunos: number | null; registros: number | null; percentual: number | null; poucosAlunos: boolean };
export type Resultado = { estado: 'pronto'; linhas: Linha[]; presenca?: LinhaPresenca[] } | { estado: 'sem-permissao' | 'erro' | 'funcao-ausente' };
export interface AdaptadorIndicadores { carregar(perfil: Perfil, periodo?: Periodo): Promise<Resultado> }
export type Agregado = { turma_id?: string; escola_id?: string; habilidade: string; alunos: number; percentual_acerto: number | null };
export type AgregadoPresenca = { turma_id?: string; escola_id?: string; alunos: number; registros: number; percentual: number | null };
export type Consulta = {
  /** Presença da chamada registrada no mesmo período. Opcional: sem ela a tela mostra só habilidades. */
  presenca?(nivel: 'turma' | 'escola'): Promise<AgregadoPresenca[]>;
  // Implementar no servidor com a sessão do usuário e RLS; nunca service_role.
  ler(view: 'indicadores_turma_habilidade' | 'indicadores_escola_habilidade'): Promise<Agregado[]>;
  turmas(escolaId: string): Promise<{ id: string; nome: string }[]>;
  escolas(redeId: string): Promise<{ id: string; nome: string }[]>;
};
export function criarAdaptador(vinculo: Vinculo | null, consulta: Consulta): AdaptadorIndicadores {
  return { async carregar(perfil) {
    if (!vinculo || vinculo.perfil !== perfil) return { estado: 'sem-permissao' };
    try {
      const direcao = vinculo.perfil === 'direcao';
      const entidades = direcao ? await consulta.turmas(vinculo.escolaId) : await consulta.escolas(vinculo.redeId);
      const nomes = new Map(entidades.map(e => [e.id, e.nome]));
      const dados = await consulta.ler(direcao ? 'indicadores_turma_habilidade' : 'indicadores_escola_habilidade');
      const linhas: Linha[] = [];
      for (const dado of dados) {
        const id = direcao ? dado.turma_id : dado.escola_id;
        if (!id || !nomes.has(id)) continue;
        if (typeof dado.habilidade !== 'string' || !dado.habilidade.trim() || !Number.isInteger(dado.alunos) || dado.alunos < 0 || (dado.percentual_acerto !== null && (!Number.isFinite(dado.percentual_acerto) || dado.percentual_acerto < 0 || dado.percentual_acerto > 100))) throw new Error('Agregado inválido');
        // Regra no servidor: nem o percentual nem a contagem chegam ao navegador nem à planilha.
        const poucosAlunos = !direcao && dado.alunos < MINIMO_ALUNOS_SECRETARIA;
        linhas.push({ id, nome: nomes.get(id)!, habilidade: dado.habilidade, alunos: poucosAlunos ? null : dado.alunos, percentual: poucosAlunos ? null : dado.percentual_acerto, poucosAlunos });
      }
      const presenca = consulta.presenca ? (await consulta.presenca(direcao ? 'turma' : 'escola')).flatMap((d): LinhaPresenca[] => {
        const id = direcao ? d.turma_id : d.escola_id;
        if (!id || !nomes.has(id)) return [];
        if (!Number.isInteger(d.alunos) || d.alunos < 0 || !Number.isInteger(d.registros) || d.registros < 0 || (d.percentual !== null && (!Number.isFinite(d.percentual) || d.percentual < 0 || d.percentual > 100))) throw new Error('Agregado inválido');
        const poucosAlunos = !direcao && d.alunos < MINIMO_ALUNOS_SECRETARIA;
        return [{ id, nome: nomes.get(id)!, alunos: poucosAlunos ? null : d.alunos, registros: poucosAlunos ? null : d.registros, percentual: poucosAlunos ? null : d.percentual, poucosAlunos }];
      }) : undefined;
      return presenca ? { estado: 'pronto', linhas, presenca } : { estado: 'pronto', linhas };
    } catch (erro) { return { estado: funcaoAusente(erro) ? 'funcao-ausente' : 'erro' }; }
  } };
}
export function criarAdaptadorFalso(): AdaptadorIndicadores {
  return { async carregar(perfil) {
    const nomes = perfil === 'direcao' ? ['6º ano A', '6º ano B', '7º ano A'] : ['Escola demonstrativa 01', 'Escola demonstrativa 02', 'Escola demonstrativa 03'];
    const presenca: LinhaPresenca[] = nomes.map((nome, i) => perfil === 'secretaria' && i === 2
      ? { id: String(i), nome, alunos: null, registros: null, percentual: null, poucosAlunos: true }
      : { id: String(i), nome, alunos: 24 + i, registros: 240 + i, percentual: [91.5, 84, 78][i]!, poucosAlunos: false });
    return { estado: 'pronto', presenca, linhas: nomes.flatMap((nome, i) => [
      { id: String(i), nome, habilidade: 'EF06MA01', alunos: 24 + i, percentual: [72.5, 48, 81][i]!, poucosAlunos: false },
      perfil === 'secretaria' && i === 2
        ? { id: String(i), nome, habilidade: 'EF06MA02', alunos: null, percentual: null, poucosAlunos: true }
        : { id: String(i), nome, habilidade: 'EF06MA02', alunos: 22 + i, percentual: [65, 53.5, 76][i]!, poucosAlunos: false },
    ]) };
  } };
}
