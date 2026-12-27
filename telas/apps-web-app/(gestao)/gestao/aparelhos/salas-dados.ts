import { randomUUID } from 'node:crypto';
import { configSupabase, escolherModo } from '../../../../lib/sessao/modo';
import { criarClienteServidor } from '../../../../lib/sessao/servidor';

export interface Sala { id: string; nome: string; ativa: boolean; desde?: string }
export type ResultadoSala = 'criada' | 'alterada' | 'repetido' | 'nome_repetido';

/** Salas da escola. Quem chama já conferiu o perfil; o banco confere de novo (função 0096, segundo fator). */
export interface GestorDeSalas {
  listar(escolaId: string): Promise<Sala[]>;
  salvar(escolaId: string, id: string, nome: string, ativa: boolean): Promise<ResultadoSala>;
}

export const NOME_SALA_MAX = 60;

/** Mesma regra da função do banco: espaços aparados e repetidos viram um só. */
export function limparNomeDeSala(nome: string): string {
  return nome.replace(/\s+/g, ' ').trim();
}

export function ordenarSalas(s: Sala[]): Sala[] {
  return [...s].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true, sensitivity: 'base' }));
}

const memoria = new Map<string, Map<string, Sala>>();

function emMemoria(): GestorDeSalas {
  const da = (e: string) => memoria.get(e) ?? memoria.set(e, new Map()).get(e)!;
  return {
    async listar(e) { return ordenarSalas([...da(e).values()]); },
    async salvar(e, id, nome, ativa) {
      const m = da(e);
      if ([...m.values()].some((s) => s.id !== id && s.nome.toLowerCase() === nome.toLowerCase())) return 'nome_repetido';
      const antes = m.get(id);
      if (!antes) { m.set(id, { id, nome, ativa, desde: new Date().toISOString() }); return 'criada'; }
      if (antes.nome === nome && antes.ativa === ativa) return 'repetido';
      m.set(id, { ...antes, nome, ativa });
      return 'alterada';
    },
  };
}

function emSupabase(): GestorDeSalas | null {
  if (!configSupabase()) return null;
  return {
    async listar(escolaId) {
      const c = await criarClienteServidor();
      if (!c) throw new Error('salas_sem_sessao');
      const { data, error } = await c.from('salas').select('id, nome, ativa, criada_em').eq('escola_id', escolaId).order('nome').limit(1000);
      if (error) throw new Error('salas_nao_lidas');
      return ordenarSalas(data.map((s) => ({ id: s.id, nome: s.nome, ativa: s.ativa, desde: s.criada_em })));
    },
    async salvar(escolaId, id, nome, ativa) {
      const c = await criarClienteServidor();
      if (!c) throw new Error('salas_sem_sessao');
      const { data, error } = await c.rpc('gestao_sala_salvar', { p_escola: escolaId, p_id: id, p_nome: nome, p_ativa: ativa });
      const r = (data as { resultado?: string } | null)?.resultado;
      if (error || !['criada', 'alterada', 'repetido', 'nome_repetido'].includes(r ?? '')) throw new Error('sala_nao_salva');
      return r as ResultadoSala;
    },
  };
}

export function gestorDeSalas(): GestorDeSalas | null {
  return escolherModo() === 'memoria' ? emMemoria() : emSupabase();
}

export const novoIdDeSala = () => randomUUID();
