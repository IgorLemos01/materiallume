import { cookies } from 'next/headers';
import { contexto } from '../copiloto/dados';
import { ItemConteudoSchema, type ItemConteudo } from './dominio';
const estado = globalThis as typeof globalThis & { __lumeConteudoTeste?: ItemConteudo[] };
export async function repositorio(turmaId: string) {
  const c = await contexto();
  if (!c.turmas.some(t => t.id === turmaId)) throw new Error('Você não tem acesso a esta turma.');
  if (c.teste && (await cookies()).get('lume_e2e_conteudo_falha')?.value === '1') throw new Error('indisponível');
  const memoria = c.teste ? (estado.__lumeConteudoTeste ??= []) : null;
  return {
    async listarSemana(inicio: string, fim: string): Promise<ItemConteudo[]> {
      if (memoria) return memoria.filter(i => i.turmaId === turmaId && i.inicio <= fim && i.fim >= inicio);
      const { data, error } = await c.cliente!.from('conteudos_programaticos').select('*').eq('turma_id', turmaId).lte('inicio', fim).gte('fim', inicio).order('inicio');
      if (error || !Array.isArray(data)) throw new Error('indisponível');
      return data.map(i => ItemConteudoSchema.parse({ id: i.id, turmaId: i.turma_id, disciplina: i.disciplina, tema: i.tema, habilidade: i.habilidade, inicio: i.inicio, fim: i.fim, situacao: i.situacao, material: i.material }));
    },
    async listar(disciplina: string): Promise<ItemConteudo[]> {
      if (memoria) return memoria.filter(i => i.turmaId === turmaId && i.disciplina === disciplina);
      const { data, error } = await c.cliente!.from('conteudos_programaticos').select('*').eq('turma_id', turmaId).eq('disciplina', disciplina).order('inicio');
      if (error || !Array.isArray(data)) throw new Error('indisponível');
      return data.map(i => ItemConteudoSchema.parse({ id: i.id, turmaId: i.turma_id, disciplina: i.disciplina, tema: i.tema, habilidade: i.habilidade, inicio: i.inicio, fim: i.fim, situacao: i.situacao, material: i.material }));
    },
    async porIds(ids: string[]): Promise<ItemConteudo[]> {
      if (memoria) return memoria.filter(i => i.turmaId === turmaId && ids.includes(i.id));
      const { data, error } = await c.cliente!.from('conteudos_programaticos').select('*').eq('turma_id', turmaId).in('id', ids);
      if (error || !Array.isArray(data)) throw new Error('indisponível');
      return data.map(i => ItemConteudoSchema.parse({ id: i.id, turmaId: i.turma_id, disciplina: i.disciplina, tema: i.tema, habilidade: i.habilidade, inicio: i.inicio, fim: i.fim, situacao: i.situacao, material: i.material }));
    },
    async salvar(itens: ItemConteudo[]) {
      if (memoria) {
        // Mesmo isolamento por turma/disciplina e lote atômico da RPC.
        for (const i of itens) {
          const atual = memoria.find(x => x.id === i.id);
          if (atual && (atual.turmaId !== i.turmaId || atual.disciplina !== i.disciplina)) throw new Error('sem permissão');
        }
        for (const i of itens) {
          const index = memoria.findIndex(x => x.id === i.id);
          if (index < 0) memoria.push(i); else memoria[index] = i;
        }
        return;
      }
      const { error } = await c.cliente!.rpc('conteudo_salvar', { p_itens: itens });
      if (error) throw new Error('indisponível');
    },
  };
}
