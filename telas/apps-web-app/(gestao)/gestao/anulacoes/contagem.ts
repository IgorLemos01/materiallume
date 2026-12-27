/** Pedidos aguardando decisão: a página e o menu contam pela mesma regra, sobre a mesma lista. */
export const contarPendentes = (itens: readonly { estado: string }[]) => itens.filter(i => i.estado === 'pendente').length;
/** Texto lido pelo leitor de tela; zero não gera texto. */
export const textoPendentes = (n: number) => n > 0 ? `${n} ${n === 1 ? 'pedido pendente' : 'pedidos pendentes'}` : '';
export type ContagemAnulacoes = { estado: 'pronto'; total: number } | { estado: 'sem-permissao' } | { estado: 'erro' };
