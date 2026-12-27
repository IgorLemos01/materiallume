// Repositório de demonstração exclusivo do modo E2E autenticado, sem banco remoto.
import { cookies } from 'next/headers';
import { cookieSessaoTeste, lerContextoTeste, modoTesteAtivo } from '../../../../lib/sessao-teste';
import type { Dados, Pedido, Registro } from './modelo';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const g = globalThis as typeof globalThis & { equipeTeste?: Map<string, { lotacoes: Registro[]; pedidos: Set<string> }> };
async function contexto() {
  if (!modoTesteAtivo()) throw new Error('Teste indisponível');
  const token = (await cookies()).get(cookieSessaoTeste)?.value;
  const c = lerContextoTeste(token);
  if (!c || c.perfil !== 'direcao') return null;
  const mapa: NonNullable<typeof g.equipeTeste> = g.equipeTeste ??= new Map();
  if (!mapa.has(token!)) mapa.set(token!, { lotacoes: [], pedidos: new Set() });
  return { c, estado: mapa.get(token!)! };
}
export async function carregarTeste(escola?: string): Promise<Dados | null> {
  const ctx = await contexto();
  if (!ctx || escola && escola !== id(1)) return null;
  return { escolas: [{ id: id(1), nome: 'Escola de demonstração' }], escolaId: id(1), professores: [{ id: id(2), nome: 'Professor de demonstração' }, { id: id(3), nome: 'Professor substituto' }], turmas: [{ id: id(4), nome: 'Turma de demonstração' }], hoje: new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date()), lotacoes: [...ctx.estado.lotacoes], indisponivel: ctx.c.cenario === 'ausente' };
}
export async function salvarTeste(p: Pedido) {
  const ctx = await contexto();
  if (!ctx || p.escola !== id(1)) throw new Error('Sem permissão');
  const { estado } = ctx;
  if (estado.pedidos.has(p.pedido)) return;
  if (p.acao === 'lotar') {
    if (![id(2), id(3)].includes(p.pessoa) || p.turma !== id(4)) throw new Error('Sem permissão');
    if (estado.lotacoes.some(l => l.pessoaId === p.pessoa && l.turmaId === p.turma && l.componente.toLowerCase() === p.componente.toLowerCase() && l.desde <= (p.ate ?? '9999-12-31') && p.desde <= (l.ate ?? '9999-12-31'))) throw new Error('Sobreposição');
    estado.lotacoes.push({ id: p.pedido, pessoaId: p.pessoa, turmaId: p.turma, componente: p.componente, desde: p.desde, ate: p.ate });
  } else {
    const l = estado.lotacoes.find(l => l.id === p.lotacao);
    if (!l || p.ate < l.desde) throw new Error('Período inválido');
    l.ate = p.ate;
  }
  estado.pedidos.add(p.pedido);
}
