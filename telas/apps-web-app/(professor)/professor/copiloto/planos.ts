import { cookies } from 'next/headers';
import type { Plano } from '../../../../../../packages/ia/src/guardrails/copiloto-tipos';
import { contexto } from './dados';
import { ListaPlanosSchema, type PlanoSalvo } from './dominio';

/** Só no modo de teste (LUME_E2E): este cookie simula o banco fora do ar. */
export const cookieFalhaPlanos = 'lume_e2e_planos_falha';
/** Nome fictício usado pelo modo de teste para provar a recusa. */
export const NOME_TESTE = 'Zuleica Quixabeira';

type Linha = PlanoSalvo & { arquivado: boolean };
const memoria = globalThis as typeof globalThis & { __lumePlanosTeste?: Linha[] };

async function banco() {
  const c = await contexto();
  if (c.teste) {
    if ((await cookies()).get(cookieFalhaPlanos)?.value === '1') throw new Error('banco indisponível');
    return { cliente: null, linhas: (memoria.__lumePlanosTeste ??= []), turmas: c.turmas };
  }
  return { cliente: c.cliente!, linhas: null, turmas: c.turmas };
}

/** Alunos que a sessão enxerga (RLS). Falha fechada: sem lista completa, não grava. */
export async function nomesDosAlunos(incluirInativos = false): Promise<{ id: string; nome: string }[]> {
  const b = await banco();
  if (!b.cliente) return [{ id: 'teste', nome: NOME_TESTE }];
  const consulta = b.cliente.from('alunos').select('id, nome').limit(1000);
  const { data, error } = await (incluirInativos ? consulta : consulta.eq('ativo', true));
  if (error || !Array.isArray(data) || data.length >= 1000) throw new Error('alunos indisponíveis');
  return data as { id: string; nome: string }[];
}

export async function salvarPlano(turmaId: string, planoId: string, plano: Plano): Promise<{ versao: number; novo: boolean }> {
  const b = await banco();
  if (b.cliente) {
    const { data, error } = await b.cliente.rpc('planos_aula_salvar', { p_turma: turmaId, p_plano: planoId, p_conteudo: plano });
    if (error || !data || typeof data.versao !== 'number') throw new Error(error?.code === '55000' ? 'arquivado' : 'falha');
    return { versao: data.versao, novo: data.novo === true };
  }
  // Espelho em memória da regra da RPC (versão nova só se o conteúdo mudou; arquivado não recebe versão).
  const doPlano = b.linhas.filter(l => l.plano_id === planoId);
  if (doPlano.some(l => l.arquivado)) throw new Error('arquivado');
  const atual = doPlano.at(-1);
  if (atual && JSON.stringify(atual.conteudo) === JSON.stringify(plano)) return { versao: atual.versao, novo: false };
  const versao = (atual?.versao ?? 0) + 1;
  b.linhas.push({ plano_id: planoId, versao, turma_id: turmaId, titulo: plano.titulo, conteudo: plano, aprovado_em: new Date().toISOString(), arquivado: false });
  return { versao, novo: true };
}

export async function listarPlanos(turmaId: string): Promise<PlanoSalvo[]> {
  const b = await banco();
  if (b.cliente) {
    const { data, error } = await b.cliente.rpc('planos_aula_listar', { p_turma: turmaId });
    if (error) throw new Error('falha');
    const lista = ListaPlanosSchema.safeParse(data);
    if (!lista.success) throw new Error('falha');
    return lista.data.sort((a, x) => x.aprovado_em.localeCompare(a.aprovado_em));
  }
  const atuais = new Map<string, Linha>();
  for (const l of b.linhas) if (l.turma_id === turmaId) atuais.set(l.plano_id, l);
  return [...atuais.values()].filter(l => !b.linhas.some(x => x.plano_id === l.plano_id && x.arquivado))
    .map(({ arquivado: _a, ...l }) => l).reverse();
}

export async function arquivarPlano(planoId: string): Promise<void> {
  const b = await banco();
  if (b.cliente) {
    const { error } = await b.cliente.rpc('planos_aula_arquivar', { p_plano: planoId });
    if (error) throw new Error('falha');
    return;
  }
  const doPlano = b.linhas.filter(l => l.plano_id === planoId);
  if (!doPlano.length) throw new Error('sem permissão');
  for (const l of doPlano) l.arquivado = true;
}

/** Lê inclusive versões anteriores, para o download da versão fixada na aula. */
export async function planoDeTeste(planoId: string, versao: number) {
  const b = await banco();
  if (b.cliente) throw new Error('Somente teste');
  return b.linhas.find(p => p.plano_id === planoId && p.versao === versao);
}
