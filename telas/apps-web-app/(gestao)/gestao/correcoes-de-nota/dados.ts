import { z } from 'zod';
import { contextoClassroom } from '../../../../lib/classroom/acesso';
import { criarLeituraCorrecoes } from '../../../../lib/correcao/leitura';
import { listaCompleta } from './paginacao';

import { Filtro, type Filtros } from './modelo';
export { Filtro, type Filtros } from './modelo';
export async function direcao() {
  const ctx = await contextoClassroom();
  if (!ctx || ctx.sessao.perfil !== 'direcao' || !ctx.sessao.escolaId) throw new Error('Sem permissão. Confirme o acesso de direção e o segundo fator.');
  const escolaId = z.uuid().parse(ctx.sessao.escolaId);
  const escola = await ctx.cliente.from('escolas').select('fuso').eq('id', escolaId).single();
  if (escola.error || !escola.data?.fuso) throw new Error('Não foi possível consultar o fuso da escola.');
  return { ...ctx, escolaId, fuso: z.string().parse(escola.data.fuso) };
}
/** A RPC usa cursor. Completa o snapshot antes de passar pela guarda de listas. */
export async function listar(filtro: Filtros) {
  const ctx = await direcao();
  const leitura = criarLeituraCorrecoes(ctx.cliente);
  return listaCompleta(cursor => leitura.direcao(ctx.escolaId, cursor, 100, Filtro.parse(filtro)));
}
