'use server';
import { revalidatePath } from 'next/cache';
import { idsParaMarcar } from './paginacao';
import { direcao, Filtro, listar } from './dados';
import { criarLeituraCorrecoes } from '../../../../lib/correcao/leitura';
export async function marcar(form: FormData) {
  const ctx = await direcao();
  const filtro = Filtro.parse(Object.fromEntries(form));
  const itens = await listar(filtro);
  const ids = idsParaMarcar(itens, form.get('id'));
  const leitura = criarLeituraCorrecoes(ctx.cliente);
  for (const id of ids) await leitura.marcarVista(id);
  revalidatePath('/gestao', 'layout');
}
