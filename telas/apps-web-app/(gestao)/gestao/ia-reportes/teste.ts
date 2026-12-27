import { cookies } from 'next/headers';
import { bancoReportesTeste } from '../../../../lib/ia/reportes-teste';
import { cookieSessaoTeste, lerContextoTeste } from '../../../../lib/sessao-teste';
import type { Reporte } from './dados';
const ESCOLA = '00000000-0000-4000-8000-0000000000e1';
async function permitido() {
  const c = lerContextoTeste((await cookies()).get(cookieSessaoTeste)?.value);
  return c?.perfil === 'direcao' && c.escopo !== 'outra-escola';
}
export async function carregarTeste(pagina = 1) {
  if (!await permitido()) return null;
  const todos = [...bancoReportesTeste().reportes.values()];
  return { temMais: todos.length > pagina * 50, reportes: todos.slice((pagina - 1) * 50, pagina * 50).map(({ aluno_id: _, ...r }) => ({ ...r, escola_id: ESCOLA, turma: 'Turma de demonstração', funcao: r.funcao as Reporte['funcao'] })), fusos: { [ESCOLA]: 'America/Sao_Paulo' } };
}
export async function salvarTeste(p: { id: string; situacao: Reporte['situacao']; observacao: string }) {
  if (!await permitido()) return { ok: false, mensagem: 'Sem permissão.' };
  const r = bancoReportesTeste().reportes.get(p.id);
  if (!r) return { ok: false, mensagem: 'Reporte indisponível.' };
  Object.assign(r, { situacao: p.situacao, observacao: p.observacao });
  return { ok: true, mensagem: 'Acompanhamento salvo.' };
}
