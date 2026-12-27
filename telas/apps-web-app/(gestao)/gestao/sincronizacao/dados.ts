import { z } from 'zod';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { modoTesteAtivo } from '../../../../lib/sessao-teste';
import { lerTodas } from '../../../../lib/leitura/paginas';
import { alvoInicial } from '../../../../lib/formularios/alvo';
import { EscolaSchema } from '../equipe/modelo';
import { FalhaSincronizacao, PAGINA, PaginaSchema, mensagemErro, indisponivel, proximoCursor, type Cursor, type Dados } from './modelo';
export async function carregar(escola?: string, cursor?: Cursor): Promise<Dados | null> {
  if (modoTesteAtivo()) return (await import('./teste')).carregar(escola, cursor);
  const ctx = await contextoClassroom();
  if (!ctx) return null;
  const c = ctx.cliente;
  const escolas = z.array(EscolaSchema).parse(await lerTodas((i, f) => c.rpc('escolas_geridas_lista', {}, { count: 'exact' }).order('id').range(i, f), (e: { id: string }) => e.id));
  const escolaId = alvoInicial(escolas, escola);
  if (escola && !escolaId) return null;
  const dados: Dados = { escolas, escolaId, recusas: [] };
  if (!escolaId) return dados;
  try {
    // Uma página por vez (A-45): o banco devolve até 50, o total e quantas não couberam no teto da escola.
    const r = await c.rpc('sincronizacao_recusas_pagina', { p: { escolaId, limite: PAGINA, ...(cursor ?? {}) } });
    if (r.error) throw new FalhaSincronizacao(r.error.code ?? '');
    const pagina = PaginaSchema.parse(r.data);
    Object.assign(dados, { recusas: pagina.itens, total: pagina.total, naoGuardadas: pagina.naoGuardadas,
      proxima: proximoCursor(pagina.itens, pagina.temMais), paginada: !!cursor });
  } catch (e) {
    // Só a função ausente mantém o resto da tela; permissão e leitura parcial avisam sem lista.
    if (e instanceof FalhaSincronizacao && ['PGRST202', '42883'].includes(e.message)) return { ...dados, indisponivel: true };
    if (e instanceof FalhaSincronizacao) throw new FalhaSincronizacao(mensagemErro(e.message));
    throw e;
  }
  return dados;
}
export { indisponivel };
