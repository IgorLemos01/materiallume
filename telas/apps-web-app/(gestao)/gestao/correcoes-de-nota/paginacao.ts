import { z } from 'zod';
import type { Cursor, ItemCorrecaoLida } from '../../../../lib/correcao/leitura';
import { lerTodas } from '../../../../lib/leitura/paginas';
/** Cursor da RPC; nenhuma lista parcial é exibida ou exportada. */
export async function listaCompleta(ler: (cursor?: Cursor) => Promise<{ itens: ItemCorrecaoLida[]; proximo: Cursor | null }>) {
  const itens: ItemCorrecaoLida[] = [];
  const vistos = new Set<string>();
  let cursor: Cursor | undefined;
  do {
    const pagina = await ler(cursor);
    for (const item of pagina.itens) {
      if (vistos.has(item.id)) throw new Error('A lista mudou durante a leitura. Consulte novamente.');
      vistos.add(item.id); itens.push(item);
    }
    cursor = pagina.proximo ?? undefined;
    if (cursor && !pagina.itens.length) throw new Error('Leitura incompleta.');
  } while (cursor);
  return lerTodas(async (de, ate) => ({ data: itens.slice(de, ate + 1), error: null, count: itens.length }), i => i.id);
}
export function idsParaMarcar(itens: ItemCorrecaoLida[], id: FormDataEntryValue | null) {
  const ids = id ? [z.uuid().parse(id)] : itens.filter(i => !i.vista).map(i => i.id);
  if (ids.some(id => !itens.some(i => i.id === id))) throw new Error('Correção fora da lista.');
  return ids;
}
