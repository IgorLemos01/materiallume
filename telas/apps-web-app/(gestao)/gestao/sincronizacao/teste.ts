// Dados artificiais, exclusivamente no modo E2E autenticado. Nunca usado em produção.
import { cookies } from 'next/headers';
import { cookieSessaoTeste, lerContextoTeste, modoTesteAtivo } from '../../../../lib/sessao-teste';
import { revalidatePath } from 'next/cache';
import { FalhaSincronizacao, mensagemErro, PAGINA, proximoCursor, type Cursor, type Dados, type Recusa } from './modelo';
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const g = globalThis as typeof globalThis & { recusasTeste?: Map<string, Set<string>> };
async function contexto() {
  const token = (await cookies()).get(cookieSessaoTeste)?.value;
  const c = lerContextoTeste(token);
  if (!modoTesteAtivo() || c?.perfil !== 'direcao' || c.escopo !== 'turma-principal') return null;
  return { c, token: token! };
}
const base: Recusa[] = [
  { id: id(901), tipo: 'presenca', registro_em: '2026-12-10', turma_nome: 'Turma de demonstração', aluno_nome: 'Aluno de demonstração', motivo: 'fora_do_escopo', tentativas: 3, ultima_em: '2026-12-11T12:00:00Z', resolvida_em: null },
  { id: id(902), tipo: 'nota', registro_em: '2026-12-11', turma_nome: 'Turma de demonstração', aluno_nome: 'Aluno de demonstração', motivo: 'aguardando_revisao', tentativas: 1, ultima_em: '2026-12-11T13:00:00Z', resolvida_em: null },
  { id: id(903), tipo: 'quiz_resposta', registro_em: null, turma_nome: null, aluno_nome: null, motivo: 'dados_invalidos', tentativas: 1, ultima_em: '2026-12-12T09:00:00Z', resolvida_em: null },
];
export async function carregar(escola?: string, cursor?: Cursor): Promise<Dados | null> {
  const ctx = await contexto();
  if (!ctx || (escola && escola !== id(1))) return null;
  if (ctx.c.cenario === 'ausente') return { escolas: [{ id: id(1), nome: 'Escola de demonstração' }], escolaId: id(1), recusas: [], indisponivel: true };
  if (ctx.c.cenario === 'tristeza') throw new FalhaSincronizacao(mensagemErro());
  const vazio = ctx.c.cenario === 'isolamento';
  const resolvidas = (g.recusasTeste ??= new Map()).get(ctx.token) ?? new Set<string>();
  const todas = ctx.c.cenario === 'compartilhado' ? Array.from({ length: 121 }, (_, i) => ({ ...base[0]!, id: id(1000 + i), primeira_em: new Date(Date.UTC(2026, 11, 12, 12, 0, -i)).toISOString() })) : base;
  const pendentes = vazio ? [] : todas.filter(r => !resolvidas.has(r.id));
  const filtradas = cursor ? pendentes.filter(r => r.primeira_em && (r.primeira_em < cursor.antesEm || (r.primeira_em === cursor.antesEm && r.id < cursor.antesId))) : pendentes;
  const itens = filtradas.slice(0, PAGINA);
  return { escolas: [{ id: id(1), nome: 'Escola de demonstração' }], escolaId: id(1), recusas: itens,
    total: pendentes.length, proxima: proximoCursor(itens, filtradas.length > PAGINA), paginada: !!cursor };
}
export async function resolver(alvo: string) {
  const ctx = await contexto();
  if (!ctx || !base.some(r => r.id === alvo)) return { mensagem: mensagemErro('42501') };
  const mapa = (g.recusasTeste ??= new Map());
  mapa.set(ctx.token, (mapa.get(ctx.token) ?? new Set()).add(alvo));
  revalidatePath('/gestao/sincronizacao');
  return { mensagem: 'Marcado como resolvido.', sucesso: true };
}
